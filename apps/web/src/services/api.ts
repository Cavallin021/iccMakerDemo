const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
/** Origem da API sem o sufixo /api, usada para montar URLs de mídia. */
export const API_ORIGIN = API_URL.replace(/\/api\/?$/, '');

export type Role = 'admin' | 'canticos';

/** URL de uma mídia: Cloudinary (absoluta) ou arquivo servido pela API em /uploads. */
export const mediaUrl = (ref: string) => /^https?:\/\//.test(ref) ? ref : `${API_ORIGIN}${ref}`;

/** URL de um slide de cântico, incluindo o formato legado (nome de arquivo dentro de apps/canticos). */
export const songImageUrl = (option: Pick<Option, 'filePath'>, image: string) => {
  if (/^https?:\/\//.test(image) || image.startsWith('/uploads/')) return mediaUrl(image);
  const folderName = (option.filePath || '').split('/').pop();
  return `${API_ORIGIN}/static/${folderName}/${image}`;
};

export const getDemoCredentials = async (): Promise<{ admin: string; canticos: string } | null> => {
  try {
    const response = await fetch(`${API_URL}/auth/demo`, { redirect: 'error' });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
};

sessionStorage.removeItem('studio_password');
sessionStorage.removeItem('canticos_password');

const sessionKey = (role: Role) => `icc_session_${role}`;
const sessionEvent = 'icc-session-changed';

export const hasSession = (role: Role) => sessionStorage.getItem(sessionKey(role)) !== null;

export const subscribeSessions = (listener: () => void) => {
  window.addEventListener(sessionEvent, listener);
  return () => window.removeEventListener(sessionEvent, listener);
};

const setSession = (role: Role, token: string | null) => {
  if (token) sessionStorage.setItem(sessionKey(role), token);
  else sessionStorage.removeItem(sessionKey(role));
  window.dispatchEvent(new Event(sessionEvent));
};

const sessionFetch = async (role: Role, url: string, init: RequestInit = {}) => {
  const token = sessionStorage.getItem(sessionKey(role));
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(url, { ...init, headers, redirect: 'error' });
  if (response.status === 401 && token && sessionStorage.getItem(sessionKey(role)) === token) {
    setSession(role, null);
  }
  return response;
};

const apiFetch = (role: Role, path: string, init?: RequestInit) =>
  sessionFetch(role, `${API_URL}${path}`, init);

export const endSession = (role: Role) => {
  if (!hasSession(role)) return;
  const request = apiFetch(role, '/auth/session', { method: 'DELETE' });
  setSession(role, null);
  void request.catch(() => undefined);
};

export interface Option {
  _id: string;
  title: string;
  category: string;
  slidesCount: number;
  filePath: string;
  originalFileName: string;
  images: string[];
  lyrics?: string;
  createdAt: string;
}

export const getOptions = async (role: Role): Promise<Option[]> => {
  const response = await apiFetch(role, '/options');
  if (!response.ok) {
    throw new Error('Erro ao buscar opções');
  }
  return response.json();
};

export const createOption = async (formData: FormData): Promise<Option> => {
  const response = await apiFetch('admin', '/options', {
    method: 'POST',
    body: formData,
  });
  if (!response.ok) {
    throw new Error('Erro ao criar opção');
  }
  return response.json();
};

export const deleteOption = async (id: string): Promise<void> => {
  const response = await apiFetch('admin', `/options/${id}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error('Erro ao deletar opção');
  }
};

export interface PresentationDownload {
  name: string;
  index: number;
}

export interface PresentationResult {
  jobId: string;
  message: string;
  /** Preenchido quando a API não envia e-mail e disponibiliza os arquivos para download. */
  downloads: PresentationDownload[];
}

export const generatePresentation = async (
  optionIds: string[],
  extraImages: File[] = [],
  preachTheme: string = '',
  preachTitle: string = '',
  includeBirthdays: boolean = false,
  noticeDuration: number = 10,
  noticeSlides?: (string | File)[]
): Promise<PresentationResult> => {
  const formData = new FormData();
  formData.append('optionIds', JSON.stringify(optionIds));
  formData.append('preachTheme', preachTheme);
  formData.append('preachTitle', preachTitle);
  formData.append('includeBirthdays', String(includeBirthdays));
  formData.append('noticeDuration', String(noticeDuration));

  if (noticeSlides) {
    let temporaryIndex = 0;
    const order = noticeSlides.map(slide => {
      if (typeof slide === 'string') return slide;
      formData.append('temporaryNotices', slide);
      return temporaryIndex++;
    });
    formData.append('noticeOrder', JSON.stringify(order));
  }

  extraImages.forEach((file) => {
    formData.append('extraImages', file);
  });

  const response = await apiFetch('admin', '/options/generate', {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || 'Erro ao gerar apresentação');
  }

  const { jobId } = await response.json();
  for (let attempt = 0; attempt < 300; attempt++) {
    await new Promise(resolve => window.setTimeout(resolve, 3000));
    const result = await apiFetch('admin', `/options/generate/${jobId}`, {
      cache: 'no-store',
    });
    const job = await result.json();
    if (!result.ok || job.status === 'error') throw new Error(job.message || 'Erro ao gerar apresentação');
    if (job.status === 'success') {
      return { jobId, message: job.message || 'A apresentação está pronta.', downloads: job.downloads ?? [] };
    }
  }
  throw new Error('A apresentação ainda está em processamento. Confira o e-mail antes de tentar novamente.');
};

/** Baixa um arquivo gerado. A rota exige o token, então o download passa por fetch + Blob. */
export const downloadPresentationFile = async (jobId: string, { index, name }: PresentationDownload) => {
  const response = await apiFetch('admin', `/options/generate/${jobId}/files/${index}`);
  if (!response.ok) throw new Error('O arquivo não está mais disponível. Gere a apresentação novamente.');
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

export const generatePreviewPdf = async (role: Role, optionIds: string[], signal: AbortSignal): Promise<Blob> => {
  const response = await apiFetch(role, '/options/preview-pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ optionIds }),
    signal,
  });
  if (!response.ok) throw new Error('Não foi possível gerar a prévia em PDF.');
  return response.blob();
};

export const signIn = async (password: string, role: Role) => {
  const response = await fetch(`${API_URL}/auth/verify`, {
    method: 'POST',
    redirect: 'error',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ password, role }),
  });
  
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Erro de autenticação');
  }
  
  if (typeof data.token !== 'string') throw new Error('O servidor não iniciou a sessão.');
  setSession(role, data.token);
};

export interface Selection {
  _id: string;
  songs: string[];
  status: 'pending' | 'processed';
  createdAt: string;
}

export const createSelection = async (songs: string[]): Promise<Selection> => {
  const response = await apiFetch('canticos', '/selections', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ songs }),
  });
  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || 'Erro ao enviar seleção');
  }
  const data = await response.json();
  return data.selection;
};

export const getPendingSelections = async (): Promise<Selection[]> => {
  const response = await apiFetch('admin', '/selections/pending');
  if (!response.ok) {
    throw new Error('Erro ao buscar seleções pendentes');
  }
  return response.json();
};

export const markSelectionProcessed = async (id: string): Promise<void> => {
  const response = await apiFetch('admin', `/selections/${id}/processed`, {
    method: 'PATCH',
  });
  if (!response.ok) {
    throw new Error('Erro ao marcar seleção como processada');
  }
};
export const deleteSelection = async (id: string): Promise<void> => {
  const response = await apiFetch('admin', `/selections/${id}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error('Erro ao deletar seleção');
  }
};

export interface BirthdayPerson {
  name: string;
  date: string;
  responsavel?: string;
}

export interface WeddingAnniversary {
  casal: string;
  date: string;
  anos: number;
  bodas?: string;
}

export interface BirthdayCard {
  name: string;
  day: string;
  month: string;
  weekday: string;
  gender?: 'M' | 'F';
}

export interface WeeklyAnniversaries {
  membros: BirthdayPerson[];
  dependentes: BirthdayPerson[];
  casamentos: WeddingAnniversary[] | null;
  slidesAniversariantes: { period: string; pages: BirthdayCard[][] } | null;
}

export const getBirthdays = async (): Promise<WeeklyAnniversaries> => {
  const response = await apiFetch('admin', '/options/birthdays');
  if (!response.ok) {
    throw new Error('Erro ao buscar aniversariantes');
  }
  return response.json();
};

export const getPreaching = async (signal: AbortSignal): Promise<{ theme: string; title: string }> => {
  const response = await apiFetch('admin', '/options/preaching', { signal });
  if (!response.ok) throw new Error('Não foi possível consultar a aba Pregação.');
  return response.json();
};

export interface Notice {
  _id: string;
  title: string;
  filename: string;
  isRecurring: boolean;
  expiresAfterPresentation?: boolean;
  isActive: boolean;
  order: number;
  duration: number;
  createdAt: string;
}

const noticeMediaBase = new URL(`${API_ORIGIN}/avisos/`, window.location.href);

export const getNoticeImageUrl = (filename: string): string =>
  /^https?:\/\//.test(filename) || filename.startsWith('/uploads/')
    ? mediaUrl(filename)
    : `${noticeMediaBase.href}${encodeURIComponent(filename)}`;

export const isLocalNoticeImage = (image: string) => {
  const url = new URL(image, window.location.href);
  return url.origin === noticeMediaBase.origin && !url.username && !url.password &&
    url.pathname.startsWith(noticeMediaBase.pathname);
};

export const fetchNoticeImage = (image: string, signal?: AbortSignal) =>
  isLocalNoticeImage(image) ? sessionFetch('admin', image, { signal }) : fetch(image, { signal });

export const getNotices = async (): Promise<Notice[]> => {
  const response = await apiFetch('admin', '/notices');
  if (!response.ok) throw new Error('Erro ao buscar avisos');
  return response.json();
};

export const createNotice = async (formData: FormData): Promise<Notice> => {
  const response = await apiFetch('admin', '/notices', {
    method: 'POST',
    body: formData,
  });
  if (!response.ok) throw new Error('Não foi possível salvar o slide.');
  return response.json();
};

export const updateNotice = async (id: string, updates: Partial<Notice>): Promise<Notice> => {
  const response = await apiFetch('admin', `/notices/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  if (!response.ok) throw new Error('Erro ao atualizar aviso');
  return response.json();
};

export const deleteNotice = async (id: string): Promise<void> => {
  const response = await apiFetch('admin', `/notices/${id}`, { method: 'DELETE' });
  if (!response.ok) throw new Error('Erro ao deletar aviso');
};

export const generateNoticeVideo = async (): Promise<string> => {
  const response = await apiFetch('admin', '/notices/generate-video', { method: 'POST' });
  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || 'Erro ao gerar vídeo');
  }
  return URL.createObjectURL(await response.blob());
};

export interface Template {
  _id: string;
  position: number;
  imageUrl: string;
}

export const getTemplates = async (): Promise<Template[]> => {
  const response = await apiFetch('admin', '/templates');
  if (!response.ok) throw new Error('Falha ao carregar templates');
  return response.json();
};

export const uploadTemplate = async (position: number, file: File): Promise<void> => {
  const formData = new FormData();
  formData.append('image', file);
  formData.append('position', String(position));
  const response = await apiFetch('admin', '/templates/upload', { method: 'POST', body: formData });
  if (!response.ok) throw new Error('Erro ao fazer upload do template');
};
