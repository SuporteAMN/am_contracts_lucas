<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import ActionModal from "../components/ActionModal.vue";
import AppShell from "../components/AppShell.vue";
import {
  API_BASE_URL,
  ApiError,
  apiMultipartRequest,
  apiRequest,
} from "../services/api";
import { useAuthStore } from "../stores/auth";
import {
  contractAmendmentTypeOptions,
  contractPartyRoleOptions,
  formatDate,
  formatDateTime,
  labelForAmendmentAdjustType,
  labelForAmendmentType,
  labelForContractPartyRole,
  labelForContractStatus,
  labelForContractType,
  labelForDocumentStatus,
  labelForDocumentType,
  labelForPartnerType,
  labelForProductCategory,
  partnerTypeOptions,
  productCategoryOptions,
  toIsoDateStartOfDay,
} from "../utils/domain";
import { canOperateDomain } from "../utils/permissions";

type Contract = {
  id: string;
  contractNumber: string;
  title: string;
  description?: string | null;
  contractType: string;
  parentContractId?: string | null;
  startDate: string;
  endDate: string;
  status: string;
  statusReason?: string | null;
  terminatedAt?: string | null;
  notes?: string | null;
  updatedAt: string;
};

type Partner = { id: string; name: string; type: string; active: boolean };
type Product = { id: string; name: string; category: string; active: boolean };
type ContractParty = {
  id: string;
  role: string;
  isPrimary: boolean;
  signOrder?: number | null;
  partner: Partner;
};
type ContractProductLink = {
  productId: string;
  createdAt: string;
  product: Product;
};
type ContractAmendment = {
  id: string;
  amendmentNumber: number;
  title?: string | null;
  description?: string | null;
  amendmentType: string;
  signedAt?: string | null;
  effectiveDate?: string | null;
  notes?: string | null;
  adjusts: AmendmentAdjust[];
};
type AmendmentApiResponse = {
  id: string;
  amendmentNumber: number;
  title?: string | null;
  description?: string | null;
  type: string;
  signatureDate?: string | null;
  effectiveDate: string;
  notes?: string | null;
  adjusts: AmendmentAdjust[];
};
type AmendmentAdjust = {
  id?: string;
  adjustType: string;
  previousValue?: string | number | boolean | null;
  newValue?: string | number | boolean | null;
  notes?: string | null;
};
type AmendmentAdjustDraft = {
  adjustType: string;
  previousValue: string;
  newValue: string;
  notes: string;
};
type DocumentItem = {
  id: string;
  amendmentId?: string | null;
  fileUrl: string;
  fileName: string;
  originalFileName?: string;
  type: string;
  status: string;
  uploadedAt: string;
  description?: string | null;
  uploadedBy: { name: string };
};

type DocumentDraft = {
  file: File | null;
  type: string;
  description: string;
};

const route = useRoute();
const auth = useAuthStore();
const contractId = computed(() => route.params.id as string);
const canEdit = computed(() => canOperateDomain(auth.role));
const activeTab = ref<"overview" | "parties" | "products" | "amendments" | "documents">("overview");

const contract = ref<Contract | null>(null);
const linkedContracts = ref<Contract[]>([]);
const parties = ref<ContractParty[]>([]);
const productLinks = ref<ContractProductLink[]>([]);
const amendments = ref<ContractAmendment[]>([]);
const documents = ref<DocumentItem[]>([]);
const amendmentDocuments = ref<Record<string, DocumentItem[]>>({});
const availablePartners = ref<Partner[]>([]);
const availableProducts = ref<Product[]>([]);
const isLoading = ref(false);
const isLoadingAmendmentDocuments = ref(false);
const isLoadingPartnerCatalog = ref(false);
const isLoadingProductCatalog = ref(false);
const feedbackMessage = ref("");
const feedbackTone = ref<"success" | "error">("success");
const isQuickCreatePartnerOpen = ref(false);
const isQuickCreateProductOpen = ref(false);
const quickPartnerFeedback = ref("");
const quickPartnerTone = ref<"success" | "error">("success");
const quickProductFeedback = ref("");
const quickProductTone = ref<"success" | "error">("success");
const partyPendingRemoval = ref<ContractParty | null>(null);
const isPartyRemovalModalOpen = ref(false);
const sectionFeedback = reactive({
  partiesMessage: "",
  partiesTone: "success" as "success" | "error",
  productsMessage: "",
  productsTone: "success" as "success" | "error",
  amendmentsMessage: "",
  amendmentsTone: "success" as "success" | "error",
  contractDocumentsMessage: "",
  contractDocumentsTone: "success" as "success" | "error",
});
const amendmentSectionFeedback = reactive<
  Record<string, { message: string; tone: "success" | "error" }>
>({});

const submitting = reactive({
  party: false,
  product: false,
  amendment: false,
  contractDocument: false,
  amendmentDocumentId: "",
  quickPartner: false,
  quickProduct: false,
});

const hasLoadedPartnerCatalog = ref(false);
const hasLoadedProductCatalog = ref(false);
const hasLoadedAmendmentDocuments = ref(false);
const isLinkedContractsOpen = ref(false);
const isAmendmentCreateOpen = ref(false);
const expandedAmendmentDocumentFormId = ref<string | null>(null);
const selectedAmendmentId = ref<string | null>(null);

const partyDraft = reactive({
  partnerId: "",
  role: "CONTRATADO",
  isPrimary: false,
  signOrder: "",
});

const productDraft = reactive({
  productId: "",
});

const quickPartnerDraft = reactive({
  name: "",
  type: "OPERADORA",
  contact: "",
  notes: "",
});

const quickProductDraft = reactive({
  name: "",
  category: "SAUDE",
  notes: "",
});

const amendmentDraft = reactive({
  amendmentNumber: 1,
  title: "",
  description: "",
  amendmentType: "TERM_CHANGE",
  signedAt: "",
  effectiveDate: "",
  notes: "",
});

const amendmentAdjustDrafts = ref<AmendmentAdjustDraft[]>([
  {
    adjustType: "END_DATE",
    previousValue: "",
    newValue: "",
    notes: "",
  },
]);

const documentDraft = reactive({
  file: null as File | null,
  type: "ATTACHMENT",
  description: "",
});

const amendmentDocumentDrafts = reactive<Record<string, {
  file: File | null;
  type: string;
  description: string;
}>>({});

const totalAmendmentDocuments = computed(() =>
  Object.values(amendmentDocuments.value).reduce((total, items) => total + items.length, 0),
);

const totalDocuments = computed(
  () => documents.value.length + totalAmendmentDocuments.value,
);

const selectedAmendment = computed(
  () => amendments.value.find((item) => item.id === selectedAmendmentId.value) || null,
);

function resolveInitialTab() {
  const requestedTab = route.query.tab;

  if (
    requestedTab === "overview" ||
    requestedTab === "parties" ||
    requestedTab === "products" ||
    requestedTab === "amendments" ||
    requestedTab === "documents"
  ) {
    return requestedTab;
  }

  return "overview";
}

const overviewNextStep = computed(() => {
  if (parties.value.length === 0) {
    return "Inclua as partes do contrato para registrar os participantes formais.";
  }

  if (productLinks.value.length === 0) {
    return "Vincule os serviços do contrato para completar o escopo operacional.";
  }

  if (documents.value.length === 0) {
    return "Cadastre ao menos o documento principal do contrato para compor o acervo.";
  }

  return "Acompanhe aditivos e documentos para manter o contrato atualizado.";
});

function setFeedback(message: string, tone: "success" | "error" = "success") {
  feedbackMessage.value = message;
  feedbackTone.value = tone;
}

function setSectionFeedback(
  section:
    | "parties"
    | "products"
    | "amendments"
    | "contractDocuments",
  message: string,
  tone: "success" | "error" = "success",
) {
  if (section === "parties") {
    sectionFeedback.partiesMessage = message;
    sectionFeedback.partiesTone = tone;
    return;
  }

  if (section === "products") {
    sectionFeedback.productsMessage = message;
    sectionFeedback.productsTone = tone;
    return;
  }

  if (section === "amendments") {
    sectionFeedback.amendmentsMessage = message;
    sectionFeedback.amendmentsTone = tone;
    return;
  }

  sectionFeedback.contractDocumentsMessage = message;
  sectionFeedback.contractDocumentsTone = tone;
}

function setAmendmentSectionFeedback(
  amendmentId: string,
  message: string,
  tone: "success" | "error" = "success",
) {
  amendmentSectionFeedback[amendmentId] = { message, tone };
}

function setQuickPartnerFeedback(
  message: string,
  tone: "success" | "error" = "success",
) {
  quickPartnerFeedback.value = message;
  quickPartnerTone.value = tone;
}

function setQuickProductFeedback(
  message: string,
  tone: "success" | "error" = "success",
) {
  quickProductFeedback.value = message;
  quickProductTone.value = tone;
}

function resolveApiErrorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError) {
    return error.errors?.[0]?.message || error.message;
  }

  return fallback;
}

function openAmendmentDetail(amendmentId: string) {
  selectedAmendmentId.value = amendmentId;
}

function closeAmendmentDetail() {
  selectedAmendmentId.value = null;
  expandedAmendmentDocumentFormId.value = null;
}

function toggleAmendmentCreate() {
  isAmendmentCreateOpen.value = !isAmendmentCreateOpen.value;
}

function toggleAmendmentDocumentForm(amendmentId: string) {
  expandedAmendmentDocumentFormId.value =
    expandedAmendmentDocumentFormId.value === amendmentId ? null : amendmentId;
}

function resetQuickPartnerDraft() {
  quickPartnerDraft.name = "";
  quickPartnerDraft.type = "OPERADORA";
  quickPartnerDraft.contact = "";
  quickPartnerDraft.notes = "";
}

function resetQuickProductDraft() {
  quickProductDraft.name = "";
  quickProductDraft.category = "SAUDE";
  quickProductDraft.notes = "";
}

function resetAmendmentDraft() {
  amendmentDraft.title = "";
  amendmentDraft.description = "";
  amendmentDraft.amendmentType = "TERM_CHANGE";
  amendmentDraft.signedAt = "";
  amendmentDraft.effectiveDate = "";
  amendmentDraft.notes = "";
  amendmentAdjustDrafts.value = [
    {
      adjustType: "END_DATE",
      previousValue: "",
      newValue: "",
      notes: "",
    },
  ];
}

function amendmentAdjustInputKind(adjustType: string) {
  if (
    adjustType === "START_DATE" ||
    adjustType === "END_DATE" ||
    adjustType === "TERMINATION_DATE"
  ) {
    return "date";
  }

  if (adjustType === "CURRENT_VALUE") {
    return "number";
  }

  if (adjustType === "STATUS") {
    return "status";
  }

  if (adjustType === "AUTO_RENEWAL") {
    return "boolean";
  }

  return "text";
}

function normalizeAdjustValue(adjustType: string, value: string) {
  if (!value.trim()) {
    return undefined;
  }

  const inputKind = amendmentAdjustInputKind(adjustType);

  if (inputKind === "date") {
    return toIsoDateStartOfDay(value);
  }

  if (inputKind === "number") {
    return Number(value);
  }

  if (inputKind === "boolean") {
    return value === "true";
  }

  return value;
}

function normalizeAmendment(amendment: AmendmentApiResponse): ContractAmendment {
  return {
    id: amendment.id,
    amendmentNumber: amendment.amendmentNumber,
    title: amendment.title,
    description: amendment.description,
    amendmentType: amendment.type,
    signedAt: amendment.signatureDate,
    effectiveDate: amendment.effectiveDate,
    notes: amendment.notes,
    adjusts: amendment.adjusts ?? [],
  };
}

function toggleQuickPartnerCreate() {
  isQuickCreatePartnerOpen.value = !isQuickCreatePartnerOpen.value;
  quickPartnerFeedback.value = "";

  if (!isQuickCreatePartnerOpen.value) {
    resetQuickPartnerDraft();
  }
}

function toggleQuickProductCreate() {
  isQuickCreateProductOpen.value = !isQuickCreateProductOpen.value;
  quickProductFeedback.value = "";

  if (!isQuickCreateProductOpen.value) {
    resetQuickProductDraft();
  }
}

function ensureAmendmentDraft(amendmentId: string) {
  if (!amendmentDocumentDrafts[amendmentId]) {
    amendmentDocumentDrafts[amendmentId] = {
      file: null,
      type: "ATTACHMENT",
      description: "",
    };
  }
}

function updateDocumentDraftFile(
  target: "contract" | "amendment",
  event: Event,
  amendmentId?: string,
) {
  const input = event.target as HTMLInputElement;
  const selectedFile = input.files?.[0] ?? null;

  if (target === "contract") {
    documentDraft.file = selectedFile;
    return;
  }

  if (amendmentId) {
    ensureAmendmentDraft(amendmentId);
    amendmentDocumentDrafts[amendmentId].file = selectedFile;
  }
}

function buildDocumentFormData(draft: DocumentDraft) {
  const formData = new FormData();
  if (draft.file) {
    formData.append("file", draft.file);
  }
  formData.append("type", draft.type);
  if (draft.description.trim()) {
    formData.append("notes", draft.description.trim());
  }
  return formData;
}

function resolveDocumentUrl(fileUrl: string) {
  if (fileUrl.startsWith("http://") || fileUrl.startsWith("https://")) {
    return fileUrl;
  }

  return `${API_BASE_URL}${fileUrl}`;
}

async function openDocument(document: DocumentItem) {
  const openBlobInNewTab = async (token: string) => {
    const response = await fetch(resolveDocumentUrl(document.fileUrl), {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new ApiError("Não foi possível abrir o documento.", response.status);
    }

    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    window.open(blobUrl, "_blank", "noopener,noreferrer");
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  };

  try {
    if (!auth.accessToken) {
      throw new ApiError("Sua sessão expirou. Faça login novamente.", 401);
    }

    await openBlobInNewTab(auth.accessToken);
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 401) {
      const refreshedToken = await auth.refreshSession();

      if (refreshedToken) {
        await openBlobInNewTab(refreshedToken);
        return;
      }
    }

    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível abrir o documento.",
      "error",
    );
  }
}

async function loadDetail() {
  if (!auth.accessToken) return;
  isLoading.value = true;

  try {
    const [loadedContract, loadedParties, loadedProducts, loadedAmendments, loadedDocuments, loadedContracts] =
      await Promise.all([
        apiRequest<Contract>(`/contracts/${contractId.value}`, { token: auth.accessToken }),
        apiRequest<ContractParty[]>(`/contracts/${contractId.value}/parties`, { token: auth.accessToken }),
        apiRequest<ContractProductLink[]>(`/contracts/${contractId.value}/products`, { token: auth.accessToken }),
        apiRequest<AmendmentApiResponse[]>(`/contracts/${contractId.value}/amendments`, { token: auth.accessToken }),
        apiRequest<DocumentItem[]>(`/contracts/${contractId.value}/documents`, { token: auth.accessToken }),
        apiRequest<Contract[]>("/contracts", { token: auth.accessToken }),
      ]);

      contract.value = loadedContract;
      linkedContracts.value = loadedContracts.filter(
        (item) => item.parentContractId === loadedContract.id,
      );
      parties.value = loadedParties;
      productLinks.value = loadedProducts;
      amendments.value = loadedAmendments.map(normalizeAmendment);
      documents.value = loadedDocuments;
      amendmentDocuments.value = {};
      isLinkedContractsOpen.value = false;
    hasLoadedAmendmentDocuments.value = false;
    amendmentDraft.amendmentNumber =
      loadedAmendments.length > 0
        ? Math.max(...loadedAmendments.map((item) => item.amendmentNumber)) + 1
        : 1;
    resetAmendmentDraft();
    loadedAmendments.forEach((amendment) => ensureAmendmentDraft(amendment.id));
  } catch (error) {
    setFeedback(
      error instanceof ApiError ? error.message : "Não foi possível carregar o contrato.",
      "error",
    );
  } finally {
    isLoading.value = false;
  }
}

async function loadPartnerCatalog() {
  if (!auth.accessToken || !canEdit.value || hasLoadedPartnerCatalog.value || isLoadingPartnerCatalog.value) {
    return;
  }

  isLoadingPartnerCatalog.value = true;

  try {
    const partnersCatalog = await apiRequest<Partner[]>("/partners", {
      token: auth.accessToken,
    });
    availablePartners.value = partnersCatalog.filter((item) => item.active);
    hasLoadedPartnerCatalog.value = true;
  } catch (error) {
    setFeedback(
      error instanceof ApiError ? error.message : "Não foi possível carregar os parceiros.",
      "error",
    );
  } finally {
    isLoadingPartnerCatalog.value = false;
  }
}

async function loadProductCatalog() {
  if (!auth.accessToken || !canEdit.value || hasLoadedProductCatalog.value || isLoadingProductCatalog.value) {
    return;
  }

  isLoadingProductCatalog.value = true;

  try {
    const productsCatalog = await apiRequest<Product[]>("/products", {
      token: auth.accessToken,
    });
    availableProducts.value = productsCatalog.filter((item) => item.active);
    hasLoadedProductCatalog.value = true;
  } catch (error) {
    setFeedback(
      error instanceof ApiError ? error.message : "Não foi possível carregar os serviços.",
      "error",
    );
  } finally {
    isLoadingProductCatalog.value = false;
  }
}

async function loadAmendmentDocuments() {
  if (
    !auth.accessToken ||
    hasLoadedAmendmentDocuments.value ||
    isLoadingAmendmentDocuments.value ||
    amendments.value.length === 0
  ) {
    return;
  }

  isLoadingAmendmentDocuments.value = true;

  try {
    const amendmentEntries = await Promise.all(
      amendments.value.map(async (amendment) => {
        const docs = await apiRequest<DocumentItem[]>(
          `/contracts/${contractId.value}/amendments/${amendment.id}/documents`,
          { token: auth.accessToken },
        );
        return [amendment.id, docs] as const;
      }),
    );

    amendmentDocuments.value = Object.fromEntries(amendmentEntries);
    hasLoadedAmendmentDocuments.value = true;
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível carregar os documentos dos aditivos.",
      "error",
    );
  } finally {
    isLoadingAmendmentDocuments.value = false;
  }
}

watch(
  activeTab,
  async (tab) => {
    if (tab === "parties") {
      await loadPartnerCatalog();
    }

    if (tab === "products") {
      await loadProductCatalog();
    }

    if (tab === "amendments") {
      await Promise.all([loadAmendmentDocuments(), loadPartnerCatalog(), loadProductCatalog()]);
    }
  },
  { immediate: false },
);

watch(
  contractId,
  async (nextId, previousId) => {
    if (!nextId || nextId === previousId) {
      return;
    }

    feedbackMessage.value = "";
    activeTab.value = resolveInitialTab();
    hasLoadedAmendmentDocuments.value = false;
    amendmentDocuments.value = {};
    isLinkedContractsOpen.value = false;
    selectedAmendmentId.value = null;
    expandedAmendmentDocumentFormId.value = null;

    await loadDetail();
  },
  { immediate: false },
);

async function createParty() {
  if (!auth.accessToken || !canEdit.value) return;
  submitting.party = true;
  try {
    const created = await apiRequest<ContractParty>(`/contracts/${contractId.value}/parties`, {
      method: "POST",
      token: auth.accessToken,
      body: {
        partnerId: partyDraft.partnerId,
        role: partyDraft.role,
        isPrimary: partyDraft.isPrimary,
        signOrder: partyDraft.signOrder ? Number(partyDraft.signOrder) : undefined,
      },
    });
    parties.value = [...parties.value, created];
    partyDraft.partnerId = "";
    partyDraft.role = "CONTRATADO";
    partyDraft.isPrimary = false;
    partyDraft.signOrder = "";
    setSectionFeedback("parties", "Parte vinculada com sucesso.");
  } catch (error) {
    setSectionFeedback("parties", error instanceof ApiError ? error.message : "Não foi possível vincular a parte.", "error");
  } finally {
    submitting.party = false;
  }
}

async function removeParty(party: ContractParty) {
  if (!canEdit.value) return;
  partyPendingRemoval.value = party;
  isPartyRemovalModalOpen.value = true;
}

async function confirmPartyRemoval() {
  if (!auth.accessToken || !canEdit.value || !partyPendingRemoval.value) return;
  try {
    await apiRequest(`/contracts/${contractId.value}/parties/${partyPendingRemoval.value.id}`, {
      method: "DELETE",
      token: auth.accessToken,
    });
    parties.value = parties.value.filter((item) => item.id !== partyPendingRemoval.value?.id);
    setSectionFeedback("parties", "Parte removida do contrato.");
    isPartyRemovalModalOpen.value = false;
    partyPendingRemoval.value = null;
  } catch (error) {
    setSectionFeedback("parties", error instanceof ApiError ? error.message : "Não foi possível remover a parte.", "error");
  }
}

async function createProductLink() {
  if (!auth.accessToken || !canEdit.value) return;
  submitting.product = true;
  try {
    const created = await apiRequest<ContractProductLink>(`/contracts/${contractId.value}/products`, {
      method: "POST",
      token: auth.accessToken,
      body: { productId: productDraft.productId },
    });
    productLinks.value = [created, ...productLinks.value];
    productDraft.productId = "";
    setSectionFeedback("products", "Serviço vinculado ao contrato.");
  } catch (error) {
    setSectionFeedback("products", error instanceof ApiError ? error.message : "Não foi possível vincular o serviço.", "error");
  } finally {
    submitting.product = false;
  }
}

async function createPartnerInline() {
  if (!auth.accessToken || !canEdit.value) return;

  submitting.quickPartner = true;
  quickPartnerFeedback.value = "";

  try {
    const created = await apiRequest<Partner>("/partners", {
      method: "POST",
      token: auth.accessToken,
      body: {
        name: quickPartnerDraft.name,
        type: quickPartnerDraft.type,
        contact: quickPartnerDraft.contact || undefined,
        notes: quickPartnerDraft.notes || undefined,
        active: true,
      },
    });

    availablePartners.value = [created, ...availablePartners.value];
    partyDraft.partnerId = created.id;
    setQuickPartnerFeedback("Parceiro cadastrado e selecionado.");
    setFeedback("Parceiro criado no fluxo do contrato.");
    toggleQuickPartnerCreate();
  } catch (error) {
    setQuickPartnerFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível cadastrar o parceiro neste fluxo.",
      "error",
    );
  } finally {
    submitting.quickPartner = false;
  }
}

async function createProductInline() {
  if (!auth.accessToken || !canEdit.value) return;

  submitting.quickProduct = true;
  quickProductFeedback.value = "";

  try {
    const created = await apiRequest<Product>("/products", {
      method: "POST",
      token: auth.accessToken,
      body: {
        name: quickProductDraft.name,
        category: quickProductDraft.category,
        notes: quickProductDraft.notes || undefined,
        active: true,
      },
    });

    availableProducts.value = [created, ...availableProducts.value];
    productDraft.productId = created.id;
    setQuickProductFeedback("Serviço cadastrado e selecionado.");
    setFeedback("Serviço criado no fluxo do contrato.");
    toggleQuickProductCreate();
  } catch (error) {
    setQuickProductFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível cadastrar o serviço neste fluxo.",
      "error",
    );
  } finally {
    submitting.quickProduct = false;
  }
}

async function removeProduct(productId: string) {
  if (!auth.accessToken || !canEdit.value) return;
  try {
    await apiRequest(`/contracts/${contractId.value}/products/${productId}`, {
      method: "DELETE",
      token: auth.accessToken,
    });
    productLinks.value = productLinks.value.filter((item) => item.productId !== productId);
    setSectionFeedback("products", "Serviço desvinculado do contrato.");
  } catch (error) {
    setSectionFeedback("products", error instanceof ApiError ? error.message : "Não foi possível remover o serviço.", "error");
  }
}

async function createAmendment() {
  if (!auth.accessToken || !canEdit.value) return;
  submitting.amendment = true;
  try {
    const adjustsPayload = amendmentAdjustDrafts.value
      .map((adjust) => ({
        adjustType: adjust.adjustType,
        previousValue: normalizeAdjustValue(adjust.adjustType, adjust.previousValue),
        newValue: normalizeAdjustValue(adjust.adjustType, adjust.newValue),
        notes: adjust.notes.trim() || undefined,
      }))
      .filter(
        (adjust) =>
          adjust.previousValue !== undefined || adjust.newValue !== undefined,
      );

    const created = await apiRequest<AmendmentApiResponse>(`/contracts/${contractId.value}/amendments`, {
      method: "POST",
      token: auth.accessToken,
      body: {
        amendmentNumber: Number(amendmentDraft.amendmentNumber),
        title: amendmentDraft.title || undefined,
        description: amendmentDraft.description,
        type: amendmentDraft.amendmentType,
        signatureDate: toIsoDateStartOfDay(amendmentDraft.signedAt),
        effectiveDate: toIsoDateStartOfDay(amendmentDraft.effectiveDate),
        notes: amendmentDraft.notes || undefined,
        adjusts: adjustsPayload,
      },
    });
    const normalizedCreated = normalizeAmendment(created);
    amendments.value = [normalizedCreated, ...amendments.value];
    amendmentDocuments.value = { ...amendmentDocuments.value, [normalizedCreated.id]: [] };
    ensureAmendmentDraft(normalizedCreated.id);
    contract.value = await apiRequest<Contract>(`/contracts/${contractId.value}`, {
      token: auth.accessToken,
    });
    amendmentDraft.amendmentNumber = normalizedCreated.amendmentNumber + 1;
    resetAmendmentDraft();
    isAmendmentCreateOpen.value = false;
    selectedAmendmentId.value = normalizedCreated.id;
    setSectionFeedback("amendments", "Aditivo cadastrado com sucesso.");
  } catch (error) {
    setSectionFeedback(
      "amendments",
      resolveApiErrorMessage(error, "Não foi possível cadastrar o aditivo."),
      "error",
    );
  } finally {
    submitting.amendment = false;
  }
}

async function createDocument(target: "contract" | "amendment", amendmentId?: string) {
  if (!auth.accessToken || !canEdit.value) return;
  if (target === "contract") {
    submitting.contractDocument = true;
  } else if (amendmentId) {
    submitting.amendmentDocumentId = amendmentId;
  }
  try {
    const draft = target === "contract" ? documentDraft : amendmentDocumentDrafts[amendmentId!];
    const path =
      target === "contract"
        ? `/contracts/${contractId.value}/documents`
        : `/contracts/${contractId.value}/amendments/${amendmentId}/documents`;

    const created = await apiMultipartRequest<DocumentItem>(path, {
      method: "POST",
      token: auth.accessToken,
      formData: buildDocumentFormData(draft),
    });

    if (target === "contract") {
      documents.value = [created, ...documents.value];
      documentDraft.file = null;
      documentDraft.type = "ATTACHMENT";
      documentDraft.description = "";
      setSectionFeedback("contractDocuments", "Documento do contrato cadastrado.");
    } else if (amendmentId) {
      amendmentDocuments.value = {
        ...amendmentDocuments.value,
        [amendmentId]: [created, ...(amendmentDocuments.value[amendmentId] || [])],
      };
      amendmentDocumentDrafts[amendmentId] = {
        file: null,
        type: "ATTACHMENT",
        description: "",
      };
      setAmendmentSectionFeedback(amendmentId, "Documento do aditivo cadastrado.");
    }
  } catch (error) {
    const message = error instanceof ApiError ? error.message : "Não foi possível cadastrar o documento.";
    if (target === "contract") {
      setSectionFeedback("contractDocuments", message, "error");
    } else if (amendmentId) {
      setAmendmentSectionFeedback(amendmentId, message, "error");
    }
  } finally {
    submitting.contractDocument = false;
    submitting.amendmentDocumentId = "";
  }
}

async function updateDocumentStatus(documentId: string, action: "archive" | "delete", amendmentId?: string) {
  if (!auth.accessToken || !canEdit.value) return;
  const path = amendmentId
    ? `/contracts/${contractId.value}/amendments/${amendmentId}/documents/${documentId}/${action}`
    : `/contracts/${contractId.value}/documents/${documentId}/${action}`;
  try {
    const updated = await apiRequest<DocumentItem>(path, {
      method: "PATCH",
      token: auth.accessToken,
    });
    if (amendmentId) {
      amendmentDocuments.value = {
        ...amendmentDocuments.value,
        [amendmentId]: (amendmentDocuments.value[amendmentId] || []).map((item) =>
          item.id === updated.id ? updated : item,
        ),
      };
    } else {
      documents.value = documents.value.map((item) => (item.id === updated.id ? updated : item));
    }
    if (amendmentId) {
      setAmendmentSectionFeedback(
        amendmentId,
        action === "archive" ? "Documento arquivado." : "Documento marcado como excluído.",
      );
    } else {
      setSectionFeedback(
        "contractDocuments",
        action === "archive" ? "Documento arquivado." : "Documento marcado como excluído.",
      );
    }
  } catch (error) {
    const message = error instanceof ApiError ? error.message : "Não foi possível atualizar o documento.";
    if (amendmentId) {
      setAmendmentSectionFeedback(amendmentId, message, "error");
    } else {
      setSectionFeedback("contractDocuments", message, "error");
    }
  }
}

onMounted(loadDetail);
onMounted(() => {
  activeTab.value = resolveInitialTab();
});

watch(
  () => route.query.tab,
  () => {
    activeTab.value = resolveInitialTab();
  },
);
</script>

<template>
  <AppShell>
    <section v-if="isLoading && !contract" class="panel-card contract-detail-hero">
      <div>
        <p class="users-section-label">Contrato</p>
        <h3>Carregando detalhe contratual...</h3>
        <p class="dashboard-hero__text contract-detail-text">
          Estamos reunindo os dados principais, vínculos operacionais e acervo documental deste contrato.
        </p>
      </div>
    </section>

      <section v-if="contract" class="panel-card contract-detail-hero">
        <div class="contract-detail-hero__actions">
          <RouterLink class="ghost-button contract-detail-back" :to="{ name: 'contracts' }">
            Voltar para contratos
          </RouterLink>
          <RouterLink
            v-if="contract.parentContractId"
            class="ghost-button"
            :to="{ name: 'contract-detail', params: { id: contract.parentContractId } }"
          >
            Ir para o contrato pai
          </RouterLink>
          <button
            v-if="contract.contractType === 'PRINCIPAL' && linkedContracts.length > 0"
            class="ghost-button"
            type="button"
            @click="isLinkedContractsOpen = !isLinkedContractsOpen"
          >
            {{ isLinkedContractsOpen ? "Ocultar vinculados" : "Exibir vinculados" }}
          </button>
        </div>
        <div
          v-if="contract.contractType === 'PRINCIPAL' && linkedContracts.length > 0 && isLinkedContractsOpen"
          class="detail-subsection contract-linked-list"
        >
          <p class="users-section-label">Contratos vinculados</p>
          <div class="contract-linked-list__items">
            <RouterLink
              v-for="linkedContract in linkedContracts"
              :key="linkedContract.id"
              class="table-action"
              :to="{ name: 'contract-detail', params: { id: linkedContract.id } }"
            >
              {{ linkedContract.contractNumber }} - {{ linkedContract.title }}
            </RouterLink>
          </div>
        </div>
        <div>
          <p class="users-section-label">Contrato</p>
        <h3>{{ contract.contractNumber }} - {{ contract.title }}</h3>
        <p class="dashboard-hero__text contract-detail-text">
          {{ contract.description || "Centro operacional para acompanhar vigência, partes, serviços, aditivos e documentos do contrato." }}
        </p>
      </div>
      <div class="contract-hero-grid">
        <article class="summary-card">
          <p>Status</p>
          <h4>{{ labelForContractStatus(contract.status) }}</h4>
          <span>{{ labelForContractType(contract.contractType) }}</span>
        </article>
        <article class="summary-card">
          <p>Vigência</p>
          <h4>{{ formatDate(contract.startDate) }}</h4>
          <span>ate {{ formatDate(contract.endDate) }}</span>
        </article>
        <article class="summary-card">
          <p>Próximo passo</p>
          <h4>Organizar a operação</h4>
          <span>{{ overviewNextStep }}</span>
        </article>
      </div>
    </section>

    <nav class="detail-tabs">
      <button type="button" class="detail-tab" :class="{ 'detail-tab--active': activeTab === 'overview' }" @click="activeTab = 'overview'">Visão geral</button>
      <button type="button" class="detail-tab" :class="{ 'detail-tab--active': activeTab === 'parties' }" @click="activeTab = 'parties'">Partes</button>
      <button type="button" class="detail-tab" :class="{ 'detail-tab--active': activeTab === 'products' }" @click="activeTab = 'products'">Serviços</button>
      <button type="button" class="detail-tab" :class="{ 'detail-tab--active': activeTab === 'amendments' }" @click="activeTab = 'amendments'">Aditivos</button>
      <button type="button" class="detail-tab" :class="{ 'detail-tab--active': activeTab === 'documents' }" @click="activeTab = 'documents'">Documentos</button>
    </nav>

    <p v-if="feedbackMessage" class="feedback users-feedback" :class="feedbackTone === 'error' ? 'feedback--error' : 'feedback--success'">
      {{ feedbackMessage }}
    </p>

    <section v-if="activeTab === 'overview'" class="content-grid">
      <article class="panel-card">
        <div class="panel-card__header">
          <p>Dados principais</p>
          <h4>Identidade e resumo operacional</h4>
        </div>
        <div class="detail-list">
          <div><strong>Tipo:</strong> {{ contract ? labelForContractType(contract.contractType) : "-" }}</div>
          <div><strong>Status:</strong> {{ contract ? labelForContractStatus(contract.status) : "-" }}</div>
          <div><strong>Início:</strong> {{ contract ? formatDate(contract.startDate) : "-" }}</div>
          <div><strong>Fim:</strong> {{ contract ? formatDate(contract.endDate) : "-" }}</div>
          <div><strong>Encerramento:</strong> {{ contract ? formatDate(contract.terminatedAt) : "-" }}</div>
          <div><strong>Observações:</strong> {{ contract?.notes || "-" }}</div>
        </div>
      </article>
      <article class="panel-card panel-card--accent">
        <div class="panel-card__header">
          <p>Resumo</p>
          <h4>Volumes do contrato</h4>
        </div>
        <div class="module-stack">
          <div class="module-item"><div><strong>Partes</strong><span>Entidades participantes.</span></div><em>{{ parties.length }}</em></div>
          <div class="module-item"><div><strong>Serviços</strong><span>Itens vinculados ao contrato.</span></div><em>{{ productLinks.length }}</em></div>
          <div class="module-item"><div><strong>Aditivos</strong><span>Alterações formais registradas.</span></div><em>{{ amendments.length }}</em></div>
          <div class="module-item"><div><strong>Documentos</strong><span>Contrato e aditivos somados no acervo.</span></div><em>{{ totalDocuments }}</em></div>
        </div>
      </article>
    </section>

    <section v-if="activeTab === 'parties'" class="users-layout" :class="{ 'users-layout--single': !canEdit }">
      <article class="panel-card users-table-card">
        <div class="users-table-header">
          <div>
            <p class="users-section-label">Partes do contrato</p>
            <h4>{{ parties.length }} registros</h4>
          </div>
        </div>
        <div class="users-table-wrap">
          <div v-if="parties.length === 0" class="users-empty-state">
            Nenhuma parte vinculada até o momento. Abra o painel ao lado para registrar os participantes formais do contrato.
          </div>

          <table class="users-table">
            <thead>
              <tr>
                <th>Parceiro</th>
                <th>Papel</th>
                <th>Assinatura</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="party in parties" :key="party.id">
                <td>
                  <strong>{{ party.partner.name }}</strong>
                  <span>{{ labelForPartnerType(party.partner.type) }}</span>
                </td>
                <td>{{ labelForContractPartyRole(party.role) }}</td>
                <td>
                  <strong>{{ party.isPrimary ? "Principal" : "Secundária" }}</strong>
                  <span>Ordem: {{ party.signOrder || party.signOrder === 0 ? party.signOrder : "-" }}</span>
                </td>
                <td class="users-actions">
                  <button v-if="canEdit" class="table-action table-action--danger" type="button" @click="removeParty(party)">
                    Remover
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>

      <aside v-if="canEdit" class="panel-card users-form-card">
        <div class="panel-card__header">
          <p class="users-section-label">Nova parte</p>
          <h4>Vincula??o de parceiro ao contrato</h4>
        </div>
        <form class="users-form" @submit.prevent="createParty">
          <div v-if="isLoadingPartnerCatalog" class="detail-subsection">
            <strong>Carregando catélogo de parceiros...</strong>
            <span>Assim que a base estiver pronta, você poderá selecionar ou cadastrar uma nova parte.</span>
          </div>
          <p
            v-if="sectionFeedback.partiesMessage"
            class="feedback"
            :class="sectionFeedback.partiesTone === 'error' ? 'feedback--error' : 'feedback--success'"
          >
            {{ sectionFeedback.partiesMessage }}
          </p>

          <label class="field">
            <span>Parceiro</span>
            <select v-model="partyDraft.partnerId" class="select-field" required :disabled="!canEdit">
              <option value="">Selecione</option>
              <option v-for="partner in availablePartners" :key="partner.id" :value="partner.id">
                {{ partner.name }} ({{ labelForPartnerType(partner.type) }})
              </option>
            </select>
          </label>
          <div v-if="canEdit" class="inline-action-bar">
            <button class="ghost-button" type="button" @click="toggleQuickPartnerCreate">
              {{ isQuickCreatePartnerOpen ? "Fechar cadastro rápido" : "Novo parceiro" }}
            </button>
            <span>Cadastre um parceiro sem sair da inclusão de partes.</span>
          </div>
          <div v-if="isQuickCreatePartnerOpen" class="detail-subsection inline-create-card">
            <strong>Cadastro rápido de parceiro</strong>
            <span>
              Use este bloco para registrar uma nova entidade e já selecioná-la como parte do contrato.
            </span>
            <div class="form-grid">
              <label class="field">
                <span>Nome</span>
                <input
                  v-model="quickPartnerDraft.name"
                  type="text"
                  placeholder="Ex.: Operadora Alfa"
                  :disabled="submitting.quickPartner"
                />
              </label>
              <label class="field">
                <span>Tipo</span>
                <select
                  v-model="quickPartnerDraft.type"
                  class="select-field"
                  :disabled="submitting.quickPartner"
                >
                  <option v-for="type in partnerTypeOptions" :key="type" :value="type">
                    {{ labelForPartnerType(type) }}
                  </option>
                </select>
              </label>
            </div>
            <label class="field">
              <span>Contato</span>
              <input
                v-model="quickPartnerDraft.contact"
                type="text"
                placeholder="Nome, telefone ou e-mail de referência"
                :disabled="submitting.quickPartner"
              />
            </label>
            <label class="field">
              <span>Observações</span>
              <textarea
                v-model="quickPartnerDraft.notes"
                rows="2"
                placeholder="Informa??es ?teis para o uso contratual."
                :disabled="submitting.quickPartner"
              />
            </label>
            <p
              v-if="quickPartnerFeedback"
              class="feedback"
              :class="
                quickPartnerTone === 'error'
                  ? 'feedback--error'
                  : 'feedback--success'
              "
            >
              {{ quickPartnerFeedback }}
            </p>
            <div class="users-form__actions">
              <button
                class="primary-button"
                type="button"
                :disabled="submitting.quickPartner || !quickPartnerDraft.name.trim()"
                @click="createPartnerInline"
              >
                {{ submitting.quickPartner ? "Cadastrando..." : "Cadastrar e selecionar" }}
              </button>
              <button
                class="ghost-button ghost-button--warning"
                type="button"
                :disabled="submitting.quickPartner"
                @click="toggleQuickPartnerCreate"
              >
                Cancelar
              </button>
            </div>
          </div>
          <label class="field">
            <span>Papel</span>
            <select v-model="partyDraft.role" class="select-field" :disabled="!canEdit">
              <option v-for="role in contractPartyRoleOptions" :key="role" :value="role">
                {{ labelForContractPartyRole(role) }}
              </option>
            </select>
          </label>
          <div class="form-grid">
            <label class="toggle-field">
              <input v-model="partyDraft.isPrimary" type="checkbox" :disabled="!canEdit" />
              <span>Parte principal</span>
            </label>
            <label class="field">
              <span>Ordem de assinatura</span>
              <input v-model="partyDraft.signOrder" type="number" min="1" :disabled="!canEdit" />
            </label>
          </div>
          <div class="users-form__actions">
            <button class="primary-button" type="submit" :disabled="submitting.party || !canEdit">
              {{ submitting.party ? "Vinculando..." : "Vincular parte" }}
            </button>
          </div>
        </form>
      </aside>
      <aside v-else-if="false" class="panel-card users-form-card">
        <div class="panel-card__header">
          <p class="users-section-label">Modo consulta</p>
          <h4>Partes contratuais em leitura</h4>
        </div>
        <div class="detail-subsection">
          <strong>Seu perfil não altera as partes do contrato.</strong>
          <span>Use esta aba para consultar os parceiros vinculados, seus papéis e a ordem de assinatura.</span>
        </div>
      </aside>
    </section>

    <section v-if="activeTab === 'products'" class="users-layout" :class="{ 'users-layout--single': !canEdit }">
      <article class="panel-card users-table-card">
        <div class="users-table-header">
          <div>
            <p class="users-section-label">Serviços vinculados</p>
            <h4>{{ productLinks.length }} registros</h4>
          </div>
        </div>
        <div class="users-table-wrap">
          <div v-if="productLinks.length === 0" class="users-empty-state">
            Nenhum serviço vinculado até o momento. Use o painel ao lado para compor o escopo operacional do contrato.
          </div>

          <table class="users-table">
            <thead>
              <tr>
                <th>Serviço</th>
                <th>Categoria</th>
                <th>Incluído em</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="link in productLinks" :key="link.productId">
                <td>
                  <strong>{{ link.product.name }}</strong>
                  <span>{{ link.product.active ? "Ativo" : "Inativo" }}</span>
                </td>
                <td>{{ labelForProductCategory(link.product.category) }}</td>
                <td>{{ formatDateTime(link.createdAt) }}</td>
                <td class="users-actions">
                  <button v-if="canEdit" class="table-action table-action--danger" type="button" @click="removeProduct(link.productId)">
                    Remover
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>

      <aside v-if="canEdit" class="panel-card users-form-card">
        <div class="panel-card__header">
          <p class="users-section-label">Novo vínculo</p>
          <h4>Associar serviço ao contrato</h4>
        </div>
        <form class="users-form" @submit.prevent="createProductLink">
          <div v-if="isLoadingProductCatalog" class="detail-subsection">
            <strong>Carregando catálogo de serviços...</strong>
            <span>Assim que os itens estiverem disponíveis, você poderá vincular um serviço existente ou cadastrar um novo.</span>
          </div>
          <p
            v-if="sectionFeedback.productsMessage"
            class="feedback"
            :class="sectionFeedback.productsTone === 'error' ? 'feedback--error' : 'feedback--success'"
          >
            {{ sectionFeedback.productsMessage }}
          </p>

          <label class="field">
            <span>Serviço</span>
            <select v-model="productDraft.productId" class="select-field" required :disabled="!canEdit">
              <option value="">Selecione</option>
              <option v-for="product in availableProducts" :key="product.id" :value="product.id">
                {{ product.name }} ({{ labelForProductCategory(product.category) }})
              </option>
            </select>
          </label>
          <div v-if="canEdit" class="inline-action-bar">
            <button class="ghost-button" type="button" @click="toggleQuickProductCreate">
              {{ isQuickCreateProductOpen ? "Fechar cadastro rápido" : "Novo serviço" }}
            </button>
            <span>Cadastre um serviço sem interromper o vínculo atual.</span>
          </div>
          <div v-if="isQuickCreateProductOpen" class="detail-subsection inline-create-card">
            <strong>Cadastro rápido de serviço</strong>
            <span>
              Use este bloco para registrar um novo item do catélogo e já vinculá-lo ao contrato.
            </span>
            <div class="form-grid">
              <label class="field">
                <span>Nome</span>
                <input
                  v-model="quickProductDraft.name"
                  type="text"
                  placeholder="Ex.: Assistência médica integral"
                  :disabled="submitting.quickProduct"
                />
              </label>
              <label class="field">
                <span>Categoria</span>
                <select
                  v-model="quickProductDraft.category"
                  class="select-field"
                  :disabled="submitting.quickProduct"
                >
                  <option
                    v-for="category in productCategoryOptions"
                    :key="category"
                    :value="category"
                  >
                    {{ labelForProductCategory(category) }}
                  </option>
                </select>
              </label>
            </div>
            <label class="field">
              <span>Observações</span>
              <textarea
                v-model="quickProductDraft.notes"
                rows="2"
                placeholder="Complementos operacionais ou limitações do serviço."
                :disabled="submitting.quickProduct"
              />
            </label>
            <p
              v-if="quickProductFeedback"
              class="feedback"
              :class="
                quickProductTone === 'error'
                  ? 'feedback--error'
                  : 'feedback--success'
              "
            >
              {{ quickProductFeedback }}
            </p>
            <div class="users-form__actions">
              <button
                class="primary-button"
                type="button"
                :disabled="submitting.quickProduct || !quickProductDraft.name.trim()"
                @click="createProductInline"
              >
                {{ submitting.quickProduct ? "Cadastrando..." : "Cadastrar e selecionar" }}
              </button>
              <button
                class="ghost-button ghost-button--warning"
                type="button"
                :disabled="submitting.quickProduct"
                @click="toggleQuickProductCreate"
              >
                Cancelar
              </button>
            </div>
          </div>
          <div class="users-form__actions">
            <button class="primary-button" type="submit" :disabled="submitting.product || !canEdit">
              {{ submitting.product ? "Vinculando..." : "Vincular serviço" }}
            </button>
          </div>
        </form>
      </aside>
      <aside v-else-if="false" class="panel-card users-form-card">
        <div class="panel-card__header">
          <p class="users-section-label">Modo consulta</p>
          <h4>Serviços vinculados em leitura</h4>
        </div>
        <div class="detail-subsection">
          <strong>Seu perfil consulta, mas não altera vínculos de serviços.</strong>
          <span>Use esta aba para verificar a composição operacional do contrato e as datas de inclusão.</span>
        </div>
      </aside>
    </section>

    <section v-if="activeTab === 'amendments'" class="users-layout" :class="{ 'users-layout--single': !canEdit }">
      <article class="panel-card users-table-card">
        <div class="users-table-header">
          <div>
            <p class="users-section-label">Aditivos do contrato</p>
            <h4>{{ amendments.length }} registros</h4>
          </div>
          <button
            v-if="canEdit"
            class="primary-button"
            type="button"
            @click="toggleAmendmentCreate"
          >
            {{ isAmendmentCreateOpen ? "Fechar novo aditivo" : "Novo aditivo" }}
          </button>
        </div>

        <div v-if="isLoadingAmendmentDocuments" class="users-empty-state">
          Carregando documentos dos aditivos...
        </div>

        <div v-else-if="amendments.length === 0" class="users-empty-state">
          Nenhum aditivo registrado até o momento.
        </div>

        <div v-else class="amendment-link-list">
          <button
            v-for="amendment in amendments"
            :key="amendment.id"
            class="amendment-link-card"
            type="button"
            @click="openAmendmentDetail(amendment.id)"
          >
            <div>
              <p class="users-section-label">Aditivo {{ amendment.amendmentNumber }}</p>
              <h4>{{ amendment.title }}</h4>
              <span>
                {{ labelForAmendmentType(amendment.amendmentType) }} | Vigência
                {{ formatDate(amendment.effectiveDate) }}
              </span>
            </div>
            <span class="table-action">Detalhes</span>
          </button>
        </div>
      </article>

      <aside v-if="canEdit && isAmendmentCreateOpen" class="panel-card users-form-card">
        <div class="panel-card__header">
          <p class="users-section-label">Novo aditivo</p>
          <h4>Registrar alteração formal do contrato</h4>
        </div>
        <div class="side-note-card">
          <p class="users-section-label">Contexto</p>
          <span>
            Registre o aditivo primeiro e, na sequência, anexe o respectivo documento em PDF.
          </span>
          <span>
            Para aditivos de renovação, a data de vigência passa a atualizar automaticamente o prazo operacional do contrato.
          </span>
        </div>
        <form class="users-form" @submit.prevent="createAmendment">
          <p
            v-if="sectionFeedback.amendmentsMessage"
            class="feedback"
            :class="sectionFeedback.amendmentsTone === 'error' ? 'feedback--error' : 'feedback--success'"
          >
            {{ sectionFeedback.amendmentsMessage }}
          </p>
          <div class="form-grid form-grid--triple">
            <label class="field">
              <span>Número</span>
              <input v-model="amendmentDraft.amendmentNumber" type="number" min="1" required :disabled="!canEdit" />
            </label>
            <label class="field">
              <span>Tipo</span>
              <select v-model="amendmentDraft.amendmentType" class="select-field" :disabled="!canEdit">
                <option v-for="type in contractAmendmentTypeOptions" :key="type" :value="type">
                  {{ labelForAmendmentType(type) }}
                </option>
              </select>
            </label>
            <label class="field">
              <span>Título</span>
              <input v-model="amendmentDraft.title" type="text" required :disabled="!canEdit" />
            </label>
          </div>
          <div class="form-grid">
            <label class="field">
              <span>Assinado em</span>
              <input v-model="amendmentDraft.signedAt" type="date" :disabled="!canEdit" />
            </label>
            <label class="field">
              <span>Vigência</span>
              <input v-model="amendmentDraft.effectiveDate" type="date" required :disabled="!canEdit" />
            </label>
          </div>
          <label class="field">
            <span>Descrição</span>
            <textarea v-model="amendmentDraft.description" rows="3" required :disabled="!canEdit" />
          </label>
          <label class="field">
            <span>Observações</span>
            <textarea v-model="amendmentDraft.notes" rows="3" :disabled="!canEdit" />
          </label>
          <div class="users-form__actions">
            <button class="primary-button" type="submit" :disabled="submitting.amendment || !canEdit">
              {{ submitting.amendment ? "Registrando..." : "Registrar aditivo" }}
            </button>
          </div>
        </form>
      </aside>
      <aside v-else-if="false" class="panel-card users-form-card">
        <div class="panel-card__header">
          <p class="users-section-label">Modo consulta</p>
          <h4>Aditivos e documentos em leitura</h4>
        </div>
        <div class="detail-subsection">
          <strong>Seu perfil acompanha o histórico formal do contrato.</strong>
          <span>Consulte o conteúdo dos aditivos, seus documentos e as respectivas datas sem risco de alteração.</span>
        </div>
      </aside>
    </section>

    <div
      v-if="selectedAmendment"
      class="detail-overlay-backdrop"
      @click.self="closeAmendmentDetail"
    >
      <article class="panel-card detail-overlay-card amendment-overlay-card">
        <div class="users-table-header">
          <div>
            <p class="users-section-label">Aditivo {{ selectedAmendment.amendmentNumber }}</p>
            <h4>{{ selectedAmendment.title }}</h4>
            <span>
              {{ labelForAmendmentType(selectedAmendment.amendmentType) }}
              <template v-if="selectedAmendment.signedAt">
                | Assinado em {{ formatDate(selectedAmendment.signedAt) }}
              </template>
              | Vigência {{ formatDate(selectedAmendment.effectiveDate) }}
            </span>
          </div>
          <button class="ghost-button" type="button" @click="closeAmendmentDetail">
            Fechar
          </button>
        </div>

        <div class="detail-subsection">
          <strong>Descrição</strong>
          <span>{{ selectedAmendment.description || "Sem descrição adicional." }}</span>
        </div>

        <div v-if="selectedAmendment.adjusts.length > 0" class="detail-subsection">
          <strong>Efeitos aplicados</strong>
          <div class="amendment-adjust-list">
            <div
              v-for="adjust in selectedAmendment.adjusts"
              :key="adjust.id || `${selectedAmendment.id}-${adjust.adjustType}`"
              class="amendment-adjust-item"
            >
              <strong>{{ labelForAmendmentAdjustType(adjust.adjustType) }}</strong>
              <span>
                {{ adjust.previousValue ?? "—" }} -> {{ adjust.newValue ?? "—" }}
              </span>
            </div>
          </div>
        </div>

        <div class="users-table-wrap">
          <div
            v-if="!isLoadingAmendmentDocuments && (amendmentDocuments[selectedAmendment.id] || []).length === 0"
            class="users-empty-state"
          >
            Nenhum documento registrado para este aditivo até o momento.
          </div>

          <table v-else class="users-table">
            <thead>
              <tr>
                <th>Documento</th>
                <th>Tipo</th>
                <th>Status</th>
                <th>Upload</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="document in amendmentDocuments[selectedAmendment.id] || []"
                :key="document.id"
              >
                <td>
                  <strong>{{ document.fileName }}</strong>
                  <span>{{ document.description || "Documento armazenado no repositório institucional." }}</span>
                </td>
                <td>{{ labelForDocumentType(document.type) }}</td>
                <td>{{ labelForDocumentStatus(document.status) }}</td>
                <td>
                  <strong>{{ formatDateTime(document.uploadedAt) }}</strong>
                  <span>{{ document.uploadedBy.name }}</span>
                </td>
                <td class="users-actions">
                  <button class="table-action" type="button" @click="openDocument(document)">Abrir</button>
                  <button
                    v-if="canEdit"
                    class="table-action"
                    type="button"
                    @click="updateDocumentStatus(document.id, 'archive', selectedAmendment.id)"
                  >
                    Arquivar
                  </button>
                  <button
                    v-if="canEdit"
                    class="table-action table-action--danger"
                    type="button"
                    @click="updateDocumentStatus(document.id, 'delete', selectedAmendment.id)"
                  >
                    Excluir
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="canEdit" class="amendment-overlay-actions">
          <button class="ghost-button" type="button" @click="toggleAmendmentDocumentForm(selectedAmendment.id)">
            {{ expandedAmendmentDocumentFormId === selectedAmendment.id ? "Fechar documento" : "Novo documento" }}
          </button>
        </div>

        <form
          v-if="canEdit && expandedAmendmentDocumentFormId === selectedAmendment.id"
          class="users-form nested-form"
          @submit.prevent="createDocument('amendment', selectedAmendment.id)"
        >
          <div class="panel-card__header">
            <p class="users-section-label">Novo documento</p>
            <h4>PDF do aditivo</h4>
          </div>
          <p
            v-if="amendmentSectionFeedback[selectedAmendment.id]?.message"
            class="feedback"
            :class="amendmentSectionFeedback[selectedAmendment.id]?.tone === 'error' ? 'feedback--error' : 'feedback--success'"
          >
            {{ amendmentSectionFeedback[selectedAmendment.id]?.message }}
          </p>
          <label class="field">
            <span>Arquivo PDF</span>
            <input
              type="file"
              accept="application/pdf"
              required
              :disabled="!canEdit"
              @change="updateDocumentDraftFile('amendment', $event, selectedAmendment.id)"
            />
            <small v-if="amendmentDocumentDrafts[selectedAmendment.id].file">
              {{ amendmentDocumentDrafts[selectedAmendment.id].file?.name }}
            </small>
          </label>
          <label class="field">
            <span>Tipo documental</span>
            <select
              v-model="amendmentDocumentDrafts[selectedAmendment.id].type"
              class="select-field"
              :disabled="!canEdit"
            >
              <option value="AMENDMENT">Termo aditivo</option>
              <option value="ATTACHMENT">Anexo de aditivo</option>
              <option value="SUPPORTING_DOCUMENT">Documento de suporte</option>
            </select>
          </label>
          <label class="field">
            <span>Descrição</span>
            <textarea
              v-model="amendmentDocumentDrafts[selectedAmendment.id].description"
              rows="2"
              :disabled="!canEdit"
            />
          </label>
          <button
            class="ghost-button"
            type="submit"
            :disabled="submitting.amendmentDocumentId === selectedAmendment.id || !canEdit || !amendmentDocumentDrafts[selectedAmendment.id].file"
          >
            {{ submitting.amendmentDocumentId === selectedAmendment.id ? "Registrando..." : "Registrar documento do aditivo" }}
          </button>
        </form>
      </article>
    </div>

    <section v-if="activeTab === 'documents'" class="users-layout" :class="{ 'users-layout--single': !canEdit }">
      <article class="panel-card users-table-card">
        <div class="users-table-header">
          <div>
            <p class="users-section-label">Documentos do contrato</p>
            <h4>{{ documents.length }} registros</h4>
          </div>
        </div>
        <div class="users-table-wrap">
          <div v-if="documents.length === 0" class="users-empty-state">
            Nenhum documento direto do contrato foi registrado até o momento.
          </div>

          <table class="users-table">
            <thead>
              <tr>
                <th>Arquivo</th>
                <th>Tipo</th>
                <th>Status</th>
                <th>Upload</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="document in documents" :key="document.id">
                <td>
                  <strong>{{ document.fileName }}</strong>
                  <span>{{ document.description || "Documento armazenado no repositório institucional." }}</span>
                </td>
                <td>{{ labelForDocumentType(document.type) }}</td>
                <td>{{ labelForDocumentStatus(document.status) }}</td>
                <td>
                  <strong>{{ formatDateTime(document.uploadedAt) }}</strong>
                  <span>{{ document.uploadedBy.name }}</span>
                </td>
                <td class="users-actions">
                  <button class="table-action" type="button" @click="openDocument(document)">Abrir</button>
                  <button v-if="canEdit" class="table-action" type="button" @click="updateDocumentStatus(document.id, 'archive')">
                    Arquivar
                  </button>
                  <button v-if="canEdit" class="table-action table-action--danger" type="button" @click="updateDocumentStatus(document.id, 'delete')">
                    Excluir
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>

      <aside v-if="canEdit" class="panel-card users-form-card">
        <div class="panel-card__header">
          <p class="users-section-label">Novo documento</p>
          <h4>PDF principal ou anexo do contrato</h4>
        </div>
        <div class="side-note-card">
          <p class="users-section-label">Contexto</p>
          <span>
            Use esta área para o documento principal do contrato e seus anexos diretos.
          </span>
          <span>
            Documentos de aditivos devem ser cadastrados dentro da aba de aditivos.
          </span>
        </div>
        <form class="users-form" @submit.prevent="createDocument('contract')">
          <p
            v-if="sectionFeedback.contractDocumentsMessage"
            class="feedback"
            :class="sectionFeedback.contractDocumentsTone === 'error' ? 'feedback--error' : 'feedback--success'"
          >
            {{ sectionFeedback.contractDocumentsMessage }}
          </p>
          <label class="field">
            <span>Arquivo PDF</span>
            <input
              type="file"
              accept="application/pdf"
              required
              :disabled="!canEdit"
              @change="updateDocumentDraftFile('contract', $event)"
            />
            <small v-if="documentDraft.file">{{ documentDraft.file?.name }}</small>
          </label>
          <label class="field">
            <span>Tipo documental</span>
            <select v-model="documentDraft.type" class="select-field" :disabled="!canEdit">
              <option value="ORIGINAL_CONTRACT">Contrato original</option>
              <option value="ATTACHMENT">Anexo de contrato</option>
              <option value="SIGNED_DOCUMENT">Documento assinado</option>
              <option value="SUPPORTING_DOCUMENT">Documento de suporte</option>
            </select>
          </label>
          <label class="field">
            <span>Descrição</span>
            <textarea v-model="documentDraft.description" rows="2" :disabled="!canEdit" />
          </label>
          <button class="primary-button" type="submit" :disabled="submitting.contractDocument || !canEdit || !documentDraft.file">
            {{ submitting.contractDocument ? "Registrando..." : "Registrar documento" }}
          </button>
        </form>
      </aside>
      <aside v-else-if="false" class="panel-card users-form-card">
        <div class="panel-card__header">
          <p class="users-section-label">Modo consulta</p>
          <h4>Acervo documental em leitura</h4>
        </div>
        <div class="detail-subsection">
          <strong>Seu perfil pode consultar e abrir documentos.</strong>
          <span>Use esta aba para navegar pelo acervo do contrato e dos aditivos, com abertura direta dos arquivos registrados.</span>
        </div>
      </aside>
    </section>
    <ActionModal
    v-model="isPartyRemovalModalOpen"
    title="Remover parte do contrato"
    :description="
      partyPendingRemoval
        ? `Confirme a remo??o de ${partyPendingRemoval.partner.name} deste contrato.`
        : 'Confirme a remo??o da parte selecionada.'
    "
    confirm-label="Remover parte"
    confirm-tone="danger"
    @confirm="confirmPartyRemoval"
    @cancel="partyPendingRemoval = null"
  />
</AppShell>
</template>

