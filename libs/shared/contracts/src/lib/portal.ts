/**
 * Portal do cliente na vitrine ("Minha moto"): o que a API pública devolve
 * em /api/public/customer/me.
 */
import type {
  MaintenanceStatus,
  ServiceOrderStatus,
  ServiceOrderType,
  WarrantyKind,
} from './enums';

export interface PortalSale {
  id: string;
  vehicleName: string;
  colorName: string | null;
  plate: string | null;
  soldAt: string;
  warranties: {
    kind: WarrantyKind;
    startsAt: string;
    endsAt: string;
    description: string | null;
  }[];
  maintenance: {
    id: string;
    title: string;
    dueAt: string | null;
    dueKm: number | null;
    checklist: string[];
    status: MaintenanceStatus;
    scheduledFor: string | null;
    doneAt: string | null;
  }[];
  serviceOrders: {
    number: number;
    type: ServiceOrderType;
    status: ServiceOrderStatus;
    openedAt: string;
    deliveredAt: string | null;
    total: string;
  }[];
}

export interface PortalView {
  name: string;
  sales: PortalSale[];
}
