export const partnerTypeOptions = [
  "ADMINISTRADORA",
  "OPERADORA",
  "SEGURADORA",
  "CORRETORA",
  "ENTIDADE",
  "FORNECEDOR",
  "OUTRO",
] as const;

export const productCategoryOptions = [
  "SAUDE",
  "ODONTO",
  "SEGURO",
  "BENEFICIO",
  "SERVICO",
  "OUTRO",
] as const;

export const procurementModalityOptions = [
  "PRICE_RESEARCH",
  "TENDER",
  "QUOTATION",
  "CALL_FOR_PROPOSALS",
  "ACCREDITATION",
  "DIRECT_AWARD",
  "OTHER",
] as const;

export const procurementStatusOptions = [
  "PLANNED",
  "PUBLISHED",
  "OPEN",
  "EVALUATION",
  "AWARDED",
  "APPROVED",
  "CANCELLED",
  "CLOSED",
] as const;

export const contractTypeOptions = ["PRINCIPAL", "VINCULADO"] as const;

export const contractStatusOptions = [
  "ATIVO",
  "SUSPENSO",
  "ENCERRADO",
  "RESCINDIDO",
  "ANULADO",
] as const;

export const contractPartyRoleOptions = [
  "CONTRATANTE",
  "CONTRATADO",
  "ANUENTE",
  "ESTIPULANTE",
  "ADMINISTRADORA",
  "OPERADORA",
  "SEGURADORA",
  "CORRETORA",
  "INTERVENIENTE",
  "GESTORA",
  "FORNECEDOR",
  "OUTRO",
] as const;

export const amendmentAdjustTypeOptions = [
  "TERM_EXTENSION",
  "PRICE_ADJUSTMENT",
  "TERMINATION",
  "SERVICE_ADDITION",
  "SERVICE_REMOVAL",
  "SCOPE_CHANGE",
  "PAYMENT_TERMS_CHANGE",
  "AUTO_RENEWAL_CHANGE",
  "START_DATE_CHANGE",
  "OTHER",
] as const;

export const documentTypeOptions = [
  "ORIGINAL_CONTRACT",
  "AMENDMENT",
  "ATTACHMENT",
  "SUPPORTING_DOCUMENT",
  "SIGNED_DOCUMENT",
  "OTHER",
] as const;

export function labelForPartnerType(value: string) {
  const labels: Record<string, string> = {
    ADMINISTRADORA: "Administradora",
    OPERADORA: "Operadora",
    SEGURADORA: "Seguradora",
    CORRETORA: "Corretora",
    ENTIDADE: "Entidade",
    FORNECEDOR: "Fornecedor",
    OUTRO: "Outro",
  };

  return labels[value] ?? value;
}

export function labelForProductCategory(value: string) {
  const labels: Record<string, string> = {
    SAUDE: "Saúde",
    ODONTO: "Odonto",
    SEGURO: "Seguro",
    BENEFICIO: "Benefício",
    SERVICO: "Serviço",
    OUTRO: "Outro",
  };

  return labels[value] ?? value;
}

export function labelForProcurementModality(value: string) {
  const labels: Record<string, string> = {
    PRICE_RESEARCH: "Pesquisa de preços",
    TENDER: "Concorrência",
    QUOTATION: "Cotação",
    CALL_FOR_PROPOSALS: "Chamamento",
    ACCREDITATION: "Credenciamento",
    DIRECT_AWARD: "Contratação direta",
    OTHER: "Outro",
  };

  return labels[value] ?? value;
}

export function labelForProcurementStatus(value: string) {
  const labels: Record<string, string> = {
    PLANNED: "Planejado",
    PUBLISHED: "Publicado",
    OPEN: "Aberto",
    EVALUATION: "Em avaliação",
    AWARDED: "Adjudicado",
    APPROVED: "Aprovado",
    CANCELLED: "Cancelado",
    CLOSED: "Encerrado",
  };

  return labels[value] ?? value;
}

export function labelForContractType(value: string) {
  return value === "PRINCIPAL"
    ? "Principal"
    : value === "VINCULADO"
      ? "Vinculado"
      : value;
}

export function labelForContractStatus(value: string) {
  const labels: Record<string, string> = {
    ATIVO: "Ativo",
    SUSPENSO: "Suspenso",
    ENCERRADO: "Encerrado",
    RESCINDIDO: "Rescindido",
    ANULADO: "Anulado",
  };

  return labels[value] ?? value;
}

export function statusPillClassForContract(value: string) {
  const classes: Record<string, string> = {
    ATIVO: "status-pill--success",
    SUSPENSO: "status-pill--warning",
    ENCERRADO: "status-pill--neutral",
    RESCINDIDO: "status-pill--danger",
    ANULADO: "status-pill--danger-soft",
  };

  return classes[value] ?? "status-pill--neutral";
}

export function statusPillClassForProcurement(value: string) {
  const classes: Record<string, string> = {
    PLANNED: "status-pill--neutral",
    PUBLISHED: "status-pill--info",
    OPEN: "status-pill--success",
    EVALUATION: "status-pill--warning",
    AWARDED: "status-pill--accent",
    APPROVED: "status-pill--success-strong",
    CANCELLED: "status-pill--danger",
    CLOSED: "status-pill--slate",
  };

  return classes[value] ?? "status-pill--neutral";
}

export function labelForContractPartyRole(value: string) {
  const labels: Record<string, string> = {
    CONTRATANTE: "Contratante",
    CONTRATADO: "Contratado",
    ANUENTE: "Anuente",
    ESTIPULANTE: "Estipulante",
    ADMINISTRADORA: "Administradora",
    OPERADORA: "Operadora",
    SEGURADORA: "Seguradora",
    CORRETORA: "Corretora",
    INTERVENIENTE: "Interveniente",
    GESTORA: "Gestora",
    FORNECEDOR: "Fornecedor",
    OUTRO: "Outro",
  };

  return labels[value] ?? value;
}

export function labelForAmendmentType(value: string) {
  const labels: Record<string, string> = {
    MULTI_ADJUSTMENT: "Múltiplos efeitos",
    TERM_EXTENSION: "Alteração de prazo",
    PRICE_ADJUSTMENT: "Reajuste financeiro",
    TERMINATION: "Rescisão",
    SERVICE_ADDITION: "Acréscimo de serviço",
    SERVICE_REMOVAL: "Remoção de serviço",
    SCOPE_CHANGE: "Alteração de escopo",
    PAYMENT_TERMS_CHANGE: "Condições de pagamento",
    AUTO_RENEWAL_CHANGE: "Renovação automática",
    START_DATE_CHANGE: "Alteração de início",
    OTHER: "Outro",
  };

  return labels[value] ?? value;
}

export function labelForAmendmentAdjustType(value: string) {
  const labels: Record<string, string> = {
    TERM_EXTENSION: "Alteração de prazo",
    PRICE_ADJUSTMENT: "Reajuste",
    TERMINATION: "Rescisão",
    SERVICE_ADDITION: "Acréscimo de serviço",
    SERVICE_REMOVAL: "Remoção de serviço",
    SCOPE_CHANGE: "Alteração de escopo",
    PAYMENT_TERMS_CHANGE: "Condições de pagamento",
    AUTO_RENEWAL_CHANGE: "Renovação automática",
    START_DATE_CHANGE: "Data inicial",
    OTHER: "Outro",
  };

  return labels[value] ?? value;
}

export function labelForDocumentType(value: string) {
  const labels: Record<string, string> = {
    ORIGINAL_CONTRACT: "Contrato original",
    AMENDMENT: "Termo aditivo",
    ATTACHMENT: "Anexo",
    SUPPORTING_DOCUMENT: "Documento de suporte",
    SIGNED_DOCUMENT: "Documento assinado",
    OTHER: "Outro",
  };

  return labels[value] ?? value;
}

export function labelForDocumentStatus(value: string) {
  const labels: Record<string, string> = {
    ACTIVE: "Ativo",
    REPLACED: "Substituído",
    ARCHIVED: "Arquivado",
    DELETED: "Excluído",
  };

  return labels[value] ?? value;
}

export function formatDate(value?: string | null) {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
  }).format(new Date(value));
}

export function formatCnpj(value?: string | null) {
  if (!value) {
    return "-";
  }

  const digits = value.replace(/\D/g, "");
  if (digits.length !== 14) {
    return value;
  }

  return digits.replace(
    /^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,
    "$1.$2.$3/$4-$5",
  );
}

export function normalizeCnpj(value?: string | null) {
  return (value ?? "").replace(/\D/g, "");
}

export function isValidCnpj(value?: string | null) {
  const cnpj = normalizeCnpj(value);

  if (cnpj.length !== 14) {
    return false;
  }

  if (/^(\d)\1{13}$/.test(cnpj)) {
    return false;
  }

  const digits = cnpj.split("").map(Number);

  const calculateDigit = (base: number[]) => {
    let factor = base.length - 7;
    const total = base.reduce((sum, digit) => {
      const result = sum + digit * factor;
      factor = factor === 2 ? 9 : factor - 1;
      return result;
    }, 0);

    const remainder = total % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };

  const firstDigit = calculateDigit(digits.slice(0, 12));
  const secondDigit = calculateDigit(digits.slice(0, 13));

  return firstDigit === digits[12] && secondDigit === digits[13];
}

export function formatDateTime(value?: string | null) {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

export function toDateTimeLocalInput(value?: string | null) {
  if (!value) {
    return "";
  }

  return new Date(value).toISOString().slice(0, 16);
}

export function toDateInput(value?: string | null) {
  if (!value) {
    return "";
  }

  const date = new Date(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function toIsoDateTime(value?: string | null) {
  if (!value) {
    return undefined;
  }

  return new Date(value).toISOString();
}

export function toIsoDateStartOfDay(value?: string | null) {
  if (!value) {
    return undefined;
  }

  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 0, 0, 0, 0).toISOString();
}
