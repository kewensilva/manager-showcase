import type { Type } from '@angular/core';
import { AuroraHome } from './aurora/aurora-home';
import { AuroraLayout } from './aurora/aurora-layout';
import { BoldHome } from './bold/bold-home';
import { BoldLayout } from './bold/bold-layout';
import { ClassicHome } from './classic/classic-home';
import { ClassicLayout } from './classic/classic-layout';
import { ModernHome } from './modern/modern-home';
import { ModernLayout } from './modern/modern-layout';
import { NeonHome } from './neon/neon-home';
import { NeonLayout } from './neon/neon-layout';
import { PulseHome } from './pulse/pulse-home';
import { PulseLayout } from './pulse/pulse-layout';

/**
 * Um template controla a moldura (cabeçalho, navegação, rodapé, cores de
 * fundo) e a página inicial. Catálogo, detalhe e contato são compartilhados
 * e herdam o visual pelas variáveis CSS definidas no layout.
 */
export interface StorefrontTemplate {
  layout: Type<unknown>;
  home: Type<unknown>;
}

/**
 * Versões publicadas, por `key@versão` (mesmas chaves de TemplateVersion).
 * Uma versão nova é um novo item; versões antigas ficam enquanto alguma
 * vitrine as usar.
 */
export const TEMPLATE_REGISTRY: Record<string, StorefrontTemplate> = {
  'classic@1': { layout: ClassicLayout, home: ClassicHome },
  'modern@1': { layout: ModernLayout, home: ModernHome },
  'bold@1': { layout: BoldLayout, home: BoldHome },
  'aurora@1': { layout: AuroraLayout, home: AuroraHome },
  'neon@1': { layout: NeonLayout, home: NeonHome },
  'pulse@1': { layout: PulseLayout, home: PulseHome },
};

const FALLBACK = 'classic@1';

/** Template da vitrine; versão desconhecida cai no Clássico (nunca quebra). */
export function resolveTemplate(templateId: string): StorefrontTemplate {
  return TEMPLATE_REGISTRY[templateId] ?? TEMPLATE_REGISTRY[FALLBACK];
}
