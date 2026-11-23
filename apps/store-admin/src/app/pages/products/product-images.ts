import {
  CdkDrag,
  CdkDragDrop,
  CdkDropList,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Notify } from '@manager-showcase/admin/ui';
import {
  ProductColor,
  ProductDetail,
  ProductImage,
  StoreApi,
} from '../../core/store-api';

const MAX_IMAGES = 12;
const MAX_BYTES = 8 * 1024 * 1024;
const ACCEPT = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Galeria do veículo: envio direto ao storage, legenda (texto alternativo),
 * remoção e reordenação por arrastar. A primeira foto é a capa na vitrine.
 */
@Component({
  selector: 'sa-product-images',
  imports: [
    MatSelectModule,
    CdkDropList,
    CdkDrag,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .grid {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    figure {
      position: relative;
      display: grid;
      gap: 6px;
      width: 180px;
      margin: 0;
      padding: 8px;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: var(--sa-radius);
      background: var(--mat-sys-surface);
      cursor: grab;
    }
    img {
      width: 100%;
      aspect-ratio: 4 / 3;
      object-fit: cover;
      border-radius: 8px;
      background: var(--mat-sys-surface-container-high);
      color: transparent;
    }
    .cover {
      position: absolute;
      top: 14px;
      left: 14px;
      padding: 2px 8px;
      border-radius: 999px;
      background: var(--mat-sys-primary);
      color: var(--mat-sys-on-primary);
      font: var(--mat-sys-label-small);
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
    }
    .cdk-drag-preview {
      box-shadow: var(--mat-sys-level3);
    }
    .cdk-drag-placeholder {
      opacity: 0.3;
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
      margin-bottom: 12px;
    }
  `,
  template: `
    <div class="toolbar">
      <input
        #file
        type="file"
        hidden
        multiple
        [accept]="accept"
        (change)="upload(file)"
      />
      <button
        mat-flat-button
        type="button"
        [disabled]="busy() || items().length >= max"
        (click)="file.click()"
      >
        {{ uploading() ? 'Enviando ' + uploading() + '…' : 'Adicionar fotos' }}
      </button>
      <span class="muted"
        >{{ items().length }} de {{ max }} · arraste para ordenar · a primeira é
        a capa</span
      >
    </div>

    @if (items().length) {
      <div
        class="grid"
        cdkDropList
        cdkDropListOrientation="mixed"
        (cdkDropListDropped)="drop($event)"
      >
        @for (
          image of items();
          track image.id;
          let first = $first;
          let i = $index
        ) {
          <figure cdkDrag [cdkDragDisabled]="busy()">
            @if (first) {
              <span class="cover">Capa</span>
            }
            <img [src]="image.url" [alt]="image.altText ?? 'Foto ' + (i + 1)" />
            <mat-form-field subscriptSizing="dynamic">
              <mat-label>Legenda</mat-label>
              <input
                matInput
                [value]="image.altText ?? ''"
                maxlength="200"
                (change)="saveAlt(image, $any($event.target).value)"
              />
            </mat-form-field>
            @if (colors().length) {
              <mat-form-field subscriptSizing="dynamic">
                <mat-label>Cor</mat-label>
                <mat-select
                  [value]="image.colorId"
                  (selectionChange)="saveColor(image, $event.value)"
                >
                  <mat-option [value]="null">Todas as cores</mat-option>
                  @for (color of colors(); track color.id) {
                    <mat-option [value]="color.id">{{ color.name }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
            }
            <div class="row">
              <span class="muted">Foto {{ i + 1 }}</span>
              <button
                mat-icon-button
                type="button"
                [attr.aria-label]="'Remover foto ' + (i + 1)"
                [disabled]="busy()"
                (click)="remove(image)"
              >
                <mat-icon fontSet="material-symbols-outlined">delete</mat-icon>
              </button>
            </div>
          </figure>
        }
      </div>
    } @else {
      <p class="empty">
        Nenhuma foto ainda. Veículos com fotos recebem mais contatos.
      </p>
    }
  `,
})
export class ProductImages {
  private readonly api = inject(StoreApi);
  private readonly notify = inject(Notify);

  readonly productId = input.required<string>();
  readonly images = input.required<ProductImage[]>();
  /** Cores do configurador: cada foto pode ser de uma cor. */
  readonly colors = input<ProductColor[]>([]);
  readonly changed = output<ProductDetail>();

  /** Cópia local, atualizada na hora ao arrastar (antes da resposta da API). */
  protected readonly items = linkedSignal(() => this.images());
  protected readonly busy = signal(false);
  protected readonly uploading = signal<string | null>(null);
  protected readonly max = MAX_IMAGES;
  protected readonly accept = ACCEPT.join(',');

  private apply(product: ProductDetail): void {
    this.items.set(product.images);
    this.changed.emit(product);
  }

  protected async upload(input: HTMLInputElement): Promise<void> {
    const files = Array.from(input.files ?? []);
    input.value = '';
    const room = MAX_IMAGES - this.items().length;
    if (files.length > room) {
      this.notify.error(null, `Cabem mais ${room} foto(s) neste veículo.`);
    }
    this.busy.set(true);
    try {
      const batch = files.slice(0, room);
      for (const [index, file] of batch.entries()) {
        if (!ACCEPT.includes(file.type)) {
          this.notify.error(null, `${file.name}: use JPG, PNG ou WebP.`);
          continue;
        }
        if (file.size > MAX_BYTES) {
          this.notify.error(null, `${file.name}: máximo de 8 MB.`);
          continue;
        }
        this.uploading.set(`${index + 1}/${batch.length}`);
        this.apply(await this.api.uploadProductImage(this.productId(), file));
      }
    } catch (error) {
      this.notify.error(error, 'Não foi possível enviar a foto.');
    } finally {
      this.uploading.set(null);
      this.busy.set(false);
    }
  }

  protected async drop(event: CdkDragDrop<ProductImage[]>): Promise<void> {
    if (event.previousIndex === event.currentIndex) return;
    const previous = this.items();
    const next = [...previous];
    moveItemInArray(next, event.previousIndex, event.currentIndex);
    this.items.set(next);
    this.busy.set(true);
    try {
      this.apply(
        await this.api.reorderImages(
          this.productId(),
          next.map((i) => i.id),
        ),
      );
    } catch (error) {
      this.items.set(previous);
      this.notify.error(error);
    } finally {
      this.busy.set(false);
    }
  }

  protected async saveAlt(image: ProductImage, value: string): Promise<void> {
    try {
      this.apply(
        await this.api.updateImageAlt(
          this.productId(),
          image.id,
          value.trim() || null,
        ),
      );
    } catch (error) {
      this.notify.error(error);
    }
  }

  protected async saveColor(
    image: ProductImage,
    colorId: string | null,
  ): Promise<void> {
    try {
      this.apply(
        await this.api.updateImageColor(this.productId(), image.id, colorId),
      );
    } catch (error) {
      this.notify.error(error);
    }
  }

  protected async remove(image: ProductImage): Promise<void> {
    if (!confirm('Remover esta foto?')) return;
    this.busy.set(true);
    try {
      this.apply(await this.api.removeImage(this.productId(), image.id));
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.busy.set(false);
    }
  }
}
