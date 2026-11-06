import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_BASE_URL } from '@manager-showcase/admin/auth';
import type {
  ConfigurationSnapshot,
  MaintenanceStatus,
  ReminderChannel,
  ServiceItemKind,
  ServiceOrderStatus,
  ServiceOrderType,
  WarrantyClaimStatus,
  WarrantyKind,
} from '@manager-showcase/shared/contracts';
import { firstValueFrom } from 'rxjs';
import type { Page } from './store-api';

export interface CustomerSummary {
  id: string;
  name: string;
  document: string;
  email: string | null;
  phone: string | null;
  createdAt: string;
  _count: { sales: number; serviceOrders: number };
  sales: { vehicleName: string; soldAt: string }[];
}

export interface CustomerInput {
  name: string;
  document: string;
  email: string | null;
  phone: string | null;
  birthDate: string | null;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  notes: string | null;
}

export interface WarrantyClaim {
  id: string;
  warrantyId: string;
  description: string;
  status: WarrantyClaimStatus;
  resolution: string | null;
  serviceOrderId: string | null;
  openedAt: string;
  closedAt: string | null;
}

export interface Warranty {
  id: string;
  kind: WarrantyKind;
  startsAt: string;
  endsAt: string;
  description: string | null;
  claims: WarrantyClaim[];
}

export interface MaintenanceSchedule {
  id: string;
  saleId: string;
  title: string;
  dueAt: string | null;
  dueKm: number | null;
  checklist: string[];
  estimatedPrice: string | null;
  status: MaintenanceStatus;
  requestedAt: string | null;
  scheduledFor: string | null;
  doneAt: string | null;
  serviceOrderId: string | null;
}

export interface ScheduleRow extends MaintenanceSchedule {
  sale: {
    id: string;
    vehicleName: string;
    plate: string | null;
    customer: {
      id: string;
      name: string;
      phone: string | null;
      email: string | null;
    };
  };
  serviceOrder: {
    id: string;
    number: number;
    status: ServiceOrderStatus;
  } | null;
  reminders: { channel: ReminderChannel; stage: string; sentAt: string }[];
}

export interface Sale {
  id: string;
  customerId: string;
  productId: string | null;
  leadId: string | null;
  vehicleName: string;
  colorName: string | null;
  configuration: ConfigurationSnapshot | null;
  vin: string | null;
  plate: string | null;
  batterySerial: string | null;
  soldAt: string;
  invoiceNumber: string | null;
  total: string;
  notes: string | null;
}

export interface SaleDetail extends Sale {
  customer: {
    id: string;
    name: string;
    document: string;
    phone: string | null;
    email: string | null;
  };
  warranties: Warranty[];
  maintenance: MaintenanceSchedule[];
  serviceOrders: {
    id: string;
    number: number;
    type: ServiceOrderType;
    status: ServiceOrderStatus;
    openedAt: string;
  }[];
}

export interface SaleInput {
  customerId?: string;
  customer?: CustomerInput & { consent: true };
  leadId?: string;
  productId?: string;
  vehicleName?: string;
  colorName?: string | null;
  vin?: string | null;
  plate?: string | null;
  batterySerial?: string | null;
  soldAt: string;
  invoiceNumber?: string | null;
  total: number;
  notes?: string | null;
}

export interface ServiceOrderItem {
  id?: string;
  kind: ServiceItemKind;
  description: string;
  quantity: string;
  unitPrice: string;
}

export interface ServiceOrder {
  id: string;
  number: number;
  type: ServiceOrderType;
  status: ServiceOrderStatus;
  odometerKm: number | null;
  complaint: string;
  diagnosis: string | null;
  notes: string | null;
  openedAt: string;
  readyAt: string | null;
  deliveredAt: string | null;
  total: string;
  customer: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
    document: string;
  };
  sale: {
    id: string;
    vehicleName: string;
    vin: string | null;
    plate: string | null;
    colorName: string | null;
  } | null;
  items: ServiceOrderItem[];
  maintenance: { id: string; title: string; status: MaintenanceStatus }[];
  claims: { id: string; description: string; status: WarrantyClaimStatus }[];
}

export interface CustomerDetail extends CustomerInput {
  id: string;
  consentAt: string;
  createdAt: string;
  sales: (Sale & {
    warranties: Warranty[];
    maintenance: MaintenanceSchedule[];
  })[];
  serviceOrders: (Omit<
    ServiceOrder,
    'customer' | 'sale' | 'maintenance' | 'claims' | 'total'
  > & {
    sale: { vehicleName: string } | null;
  })[];
}

export interface WarrantyRow extends Warranty {
  sale: {
    id: string;
    vehicleName: string;
    vin: string | null;
    customer: { id: string; name: string; phone: string | null };
  };
}

export interface MaintenancePlanItem {
  id?: string;
  title: string;
  km: number | null;
  months: number | null;
  checklist: string[];
  estimatedPrice: string | null;
}

export interface AftersalesOverview {
  maintenance: { upcomingWeek: number; overdue: number; requested: number };
  serviceOrders: { open: number; ready: number };
  warranties: { expiring: number; openClaims: number };
  customers: number;
  salesLast30Days: number;
  reminderQueue: number;
}

type Query = Record<string, string | number | boolean | undefined | null>;

/** Cliente das rotas /store/aftersales (pós-venda da loja ativa). */
@Injectable({ providedIn: 'root' })
export class AftersalesApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/store/aftersales`;

  private get<T>(path: string, query: Query = {}) {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return firstValueFrom(this.http.get<T>(`${this.base}${path}`, { params }));
  }

  private send<T>(
    method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    path: string,
    body?: unknown,
  ) {
    return firstValueFrom(
      this.http.request<T>(method, `${this.base}${path}`, { body }),
    );
  }

  overview() {
    return this.get<AftersalesOverview>('/overview');
  }

  customers(query: { page: number; pageSize: number; search?: string }) {
    return this.get<Page<CustomerSummary>>('/customers', query);
  }
  customer(id: string) {
    return this.get<CustomerDetail>(`/customers/${id}`);
  }
  createCustomer(body: CustomerInput & { consent: true }) {
    return this.send<CustomerDetail>('POST', '/customers', body);
  }
  updateCustomer(id: string, body: Partial<CustomerInput>) {
    return this.send<CustomerDetail>('PATCH', `/customers/${id}`, body);
  }

  sales(query: { page: number; pageSize: number; search?: string }) {
    return this.get<Page<Sale & { customer: { id: string; name: string } }>>(
      '/sales',
      query,
    );
  }
  sale(id: string) {
    return this.get<SaleDetail>(`/sales/${id}`);
  }
  createSale(body: SaleInput) {
    return this.send<SaleDetail>('POST', '/sales', body);
  }
  updateSale(id: string, body: Partial<SaleInput>) {
    return this.send<SaleDetail>('PATCH', `/sales/${id}`, body);
  }
  deleteSale(id: string) {
    return this.send('DELETE', `/sales/${id}`);
  }

  warranties(query: {
    page: number;
    pageSize: number;
    filter?: string;
    search?: string;
  }) {
    return this.get<Page<WarrantyRow>>('/warranties', query);
  }
  createClaim(
    warrantyId: string,
    body: { description: string; openServiceOrder: boolean },
  ) {
    return this.send<WarrantyClaim>(
      'POST',
      `/warranties/${warrantyId}/claims`,
      body,
    );
  }
  updateClaim(
    id: string,
    body: { status: WarrantyClaimStatus; resolution?: string | null },
  ) {
    return this.send<WarrantyClaim>('PATCH', `/claims/${id}`, body);
  }

  maintenance(query: { page: number; pageSize: number; filter?: string }) {
    return this.get<Page<ScheduleRow>>('/maintenance', query);
  }
  reminders() {
    return this.get<ScheduleRow[]>('/reminders');
  }
  updateMaintenance(
    id: string,
    body: { status: MaintenanceStatus; scheduledFor?: string },
  ) {
    return this.send<ScheduleRow>('PATCH', `/maintenance/${id}`, body);
  }
  openMaintenanceOrder(id: string) {
    return this.send<ServiceOrder>('POST', `/maintenance/${id}/service-order`);
  }
  markReminded(id: string) {
    return this.send<ScheduleRow>('POST', `/maintenance/${id}/reminders`, {
      channel: 'WHATSAPP',
    });
  }

  maintenancePlan(productId: string) {
    return this.get<MaintenancePlanItem[]>(
      `/products/${productId}/maintenance-plan`,
    );
  }
  saveMaintenancePlan(
    productId: string,
    items: {
      title: string;
      km: number | null;
      months: number | null;
      checklist: string[];
      estimatedPrice: number | null;
    }[],
  ) {
    return this.send<MaintenancePlanItem[]>(
      'PUT',
      `/products/${productId}/maintenance-plan`,
      { items },
    );
  }

  serviceOrders(query: {
    page: number;
    pageSize: number;
    status?: string;
    open?: boolean;
    search?: string;
  }) {
    return this.get<Page<ServiceOrder>>('/service-orders', query);
  }
  serviceOrder(id: string) {
    return this.get<ServiceOrder>(`/service-orders/${id}`);
  }
  createServiceOrder(body: {
    customerId: string;
    saleId?: string;
    type: ServiceOrderType;
    complaint: string;
    odometerKm?: number | null;
  }) {
    return this.send<ServiceOrder>('POST', '/service-orders', body);
  }
  updateServiceOrder(
    id: string,
    body: {
      complaint?: string;
      diagnosis?: string | null;
      notes?: string | null;
      odometerKm?: number | null;
    },
  ) {
    return this.send<ServiceOrder>('PATCH', `/service-orders/${id}`, body);
  }
  saveServiceOrderItems(
    id: string,
    items: {
      kind: ServiceItemKind;
      description: string;
      quantity: number;
      unitPrice: number;
    }[],
  ) {
    return this.send<ServiceOrder>('PUT', `/service-orders/${id}/items`, {
      items,
    });
  }
  updateServiceOrderStatus(id: string, status: ServiceOrderStatus) {
    return this.send<ServiceOrder>('PATCH', `/service-orders/${id}/status`, {
      status,
    });
  }
}
