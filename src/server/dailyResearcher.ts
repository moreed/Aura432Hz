import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { fetchArticleMetadata, type FetchedArticleData } from './metadataFetcher.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../../data');
const DAILY_ARTICLES_FILE = path.resolve(DATA_DIR, 'daily_research_articles.json');
const RESEARCH_STATUS_FILE = path.resolve(DATA_DIR, 'daily_research_status.json');

export interface VerifiedResearchAuthor {
  name?: string;
  role?: string;
  credentials?: string;
  affiliations?: string;
  bio?: string;
  avatar?: string;
}

export interface HumanVerifiedResearchArticle
  extends Omit<FetchedArticleData, 'author' | 'authorImage'> {
  id: string;
  author?: VerifiedResearchAuthor;
  authorImage?: FetchedArticleData['authorImage'];
  isHumanArticleVerified?: boolean;
  humanVerifiedTag?: string;
  verifiedBy?: string;
  verificationMethod?: string;
  authorPhotoUrl?: string;
  writerName?: string;
  writerCredentials?: string;
  writerAffiliation?: string;
  writerBio?: string;
  autoFetchedAt: string;
  researchTopicCore?: string;
  sourceVerified: true;
}

export interface DailyResearchStatus {
  isEnabled: boolean;
  intervalHours: number;
  lastRunAt: string | null;
  nextScheduledRunAt: string;
  totalArticlesFetched: number;
  latestArticleTitle: string | null;
  activeResearchTopics: string[];
}

export interface VerifiedResearchSource {
  topic: string;
  category: 'science' | 'brainwaves' | 'solfeggio' | 'sleep' | 'protocols' | 'audio';
  sampleUrl: string;
}

// Only verified source URLs whose metadata and summary come directly from that paper belong here.
// No synthetic summaries, invented author profiles, or mismatched URLs are permitted.
export const CORE_RESEARCH_TOPICS: VerifiedResearchSource[] = [];

function normalizeText(value: unknown): string {
  return typeof value === 'string'
    ? value
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim()
    : '';
}

function isValidHttpUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string' || !raw.trim()) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Strips any author field, credential, affiliation, bio, or portrait that is not
 * backed by the paper's verified source record. Missing fields are omitted.
 */
function sanitizeAuthorFields(
  raw: Record<string, any>
): Pick<
  HumanVerifiedResearchArticle,
  'authors' | 'author' | 'authorImage' | 'authorPhotoUrl' | 'writerName' | 'writerCredentials' | 'writerAffiliation' | 'writerBio'
> {
  const verifiedAuthors = raw.verifiedFields?.authors === true;
  if (!verifiedAuthors) {
    return {};
  }

  const sourceAuthors = Array.isArray(raw.authors)
    ? raw.authors
        .filter((a: unknown): a is string => typeof a === 'string' && a.trim().length > 0)
        .map((a: string) => a.trim())
    : [];

  if (sourceAuthors.length === 0) {
    return {};
  }

  const result: Pick<
    HumanVerifiedResearchArticle,
    'authors' | 'author' | 'authorImage' | 'authorPhotoUrl' | 'writerName' | 'writerCredentials' | 'writerAffiliation' | 'writerBio'
  > = {
    authors: sourceAuthors,
    writerName: sourceAuthors.join(', '),
  };

  const authorObj: VerifiedResearchAuthor = { name: sourceAuthors.join(', ') };
  if (typeof raw.author?.credentials === 'string' && raw.author.credentials.trim() && raw.sourceVerified === true) {
    const cred = raw.author.credentials.trim();
    authorObj.credentials = cred;
    result.writerCredentials = cred;
  }
  if (typeof raw.author?.affiliations === 'string' && raw.author.affiliations.trim() && raw.sourceVerified === true) {
    const aff = raw.author.affiliations.trim();
    authorObj.affiliations = aff;
    result.writerAffiliation = aff;
  }
  if (typeof raw.author?.bio === 'string' && raw.author.bio.trim() && raw.sourceVerified === true) {
    const bio = raw.author.bio.trim();
    authorObj.bio = bio;
    result.writerBio = bio;
  }
  if (isValidHttpUrl(raw.author?.avatar) && raw.authorImage?.url === raw.author.avatar && raw.sourceVerified === true) {
    authorObj.avatar = raw.author.avatar;
    result.authorPhotoUrl = raw.author.avatar;
    result.authorImage = raw.authorImage;
  }
  result.author = authorObj;

  return result;
}

/**
 * Validates that a research article strictly pairs its own title, URL, and summary
 * from the same verified source record. Returns null for any unverified or mismatched entry.
 */
function sanitizeVerifiedArticle(raw: unknown): HumanVerifiedResearchArticle | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const item = raw as Record<string, any>;

  if (item.wasFallback === true) return null;
  if (item.sourceVerified !== true) return null;
  if (item.verifiedFields?.title !== true || item.verifiedFields?.abstract !== true) return null;

  const url = typeof item.url === 'string' ? item.url.trim() : '';
  const title = typeof item.title === 'string' ? item.title.trim() : '';
  const summary = typeof item.summary === 'string' ? item.summary.trim() : '';

  if (!isValidHttpUrl(url) || title.length < 5 || summary.length < 20) {
    return null;
  }

  // Drop records whose citation work title contradicts the paper's own title.
  const citationWorkTitle =
    typeof item.sourceCitation?.workTitle === 'string' ? item.sourceCitation.workTitle.trim() : '';
  if (citationWorkTitle && normalizeText(citationWorkTitle) !== normalizeText(title)) {
    return null;
  }

  // Drop records whose subtitle is unrelated to the paper's own summary.
  const subtitle = typeof item.subtitle === 'string' ? item.subtitle.trim() : '';
  if (subtitle) {
    const normSub = normalizeText(subtitle.replace(/\.{3}$/, ''));
    const normSum = normalizeText(summary);
    if (normSub && !normSum.includes(normSub)) {
      return null;
    }
  }

  const authorFields = sanitizeAuthorFields(item);

  const clean: HumanVerifiedResearchArticle = {
    id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `res_${Date.now()}`,
    url,
    title,
    subtitle: subtitle || '',
    category: item.category || 'science',
    publishedDate: typeof item.publishedDate === 'string' ? item.publishedDate : '',
    readTimeMinutes:
      typeof item.readTimeMinutes === 'number' && Number.isFinite(item.readTimeMinutes)
        ? item.readTimeMinutes
        : Math.max(1, Math.round(summary.split(/\s+/).length / 200)),
    sourceCitation: {
      workTitle: title,
      publication: typeof item.sourceCitation?.publication === 'string' ? item.sourceCitation.publication : '',
      yearOrDate: typeof item.sourceCitation?.yearOrDate === 'string' ? item.sourceCitation.yearOrDate : '',
      ...(typeof item.sourceCitation?.doiOrArchive === 'string' && item.sourceCitation.doiOrArchive.trim()
        ? { doiOrArchive: item.sourceCitation.doiOrArchive.trim() }
        : {}),
      copyrightNotice:
        typeof item.sourceCitation?.copyrightNotice === 'string' ? item.sourceCitation.copyrightNotice : '',
    },
    summary,
    keyTakeaways: Array.isArray(item.keyTakeaways)
      ? item.keyTakeaways.filter((k: unknown): k is string => typeof k === 'string' && k.trim().length > 0)
      : [],
    tags: Array.isArray(item.tags)
      ? item.tags.filter((t: unknown): t is string => typeof t === 'string' && t.trim().length > 0)
      : [],
    content: Array.isArray(item.content) ? item.content : [],
    verifiedFields: {
      title: true,
      authors: Boolean(authorFields.authors && authorFields.authors.length > 0),
      journal: Boolean(item.verifiedFields?.journal),
      publishedDate: Boolean(item.verifiedFields?.publishedDate),
      doi: Boolean(item.verifiedFields?.doi),
      abstract: true,
    },
    autoFetchedAt:
      typeof item.autoFetchedAt === 'string' && item.autoFetchedAt.trim()
        ? item.autoFetchedAt
        : new Date().toISOString(),
    sourceVerified: true,
    ...authorFields,
  };

  if (typeof item.bodyText === 'string' && item.bodyText.trim()) {
    clean.bodyText = item.bodyText.trim();
  }
  if (item.articleImage && isValidHttpUrl(item.articleImage.url)) {
    clean.articleImage = item.articleImage;
  }
  if (typeof item.researchTopicCore === 'string' && item.researchTopicCore.trim()) {
    clean.researchTopicCore = item.researchTopicCore.trim();
  }

  return clean;
}

function ensureDataDir() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  } catch (e) {
    console.warn('Notice ensuring data directory:', e);
  }
}

export function getDailyResearchArticles(): HumanVerifiedResearchArticle[] {
  ensureDataDir();
  try {
    if (fs.existsSync(DAILY_ARTICLES_FILE)) {
      const data = JSON.parse(fs.readFileSync(DAILY_ARTICLES_FILE, 'utf-8'));
      if (Array.isArray(data)) {
        return data
          .map((item) => sanitizeVerifiedArticle(item))
          .filter((item): item is HumanVerifiedResearchArticle => item !== null);
      }
    }
  } catch (e) {
    console.warn('Notice reading daily research articles:', e);
  }
  return [];
}

export function saveDailyResearchArticles(articles: HumanVerifiedResearchArticle[]) {
  ensureDataDir();
  try {
    const validated = articles
      .map((item) => sanitizeVerifiedArticle(item))
      .filter((item): item is HumanVerifiedResearchArticle => item !== null);
    fs.writeFileSync(DAILY_ARTICLES_FILE, JSON.stringify(validated, null, 2), 'utf-8');
  } catch (e) {
    console.error('Error saving daily research articles:', e);
  }
}

export function getDailyResearchStatus(): DailyResearchStatus {
  ensureDataDir();
  const articles = getDailyResearchArticles();
  let baseStatus: DailyResearchStatus = {
    isEnabled: true,
    intervalHours: 24,
    lastRunAt: articles.length > 0 ? articles[0].autoFetchedAt : null,
    nextScheduledRunAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    totalArticlesFetched: articles.length,
    latestArticleTitle: articles.length > 0 ? articles[0].title : null,
    activeResearchTopics: CORE_RESEARCH_TOPICS.map((t) => t.topic),
  };

  try {
    if (fs.existsSync(RESEARCH_STATUS_FILE)) {
      const saved = JSON.parse(fs.readFileSync(RESEARCH_STATUS_FILE, 'utf-8'));
      baseStatus = {
        ...baseStatus,
        ...saved,
        totalArticlesFetched: articles.length,
        latestArticleTitle: articles.length > 0 ? articles[0].title : null,
        activeResearchTopics: CORE_RESEARCH_TOPICS.map((t) => t.topic),
      };
    }
  } catch {}

  return baseStatus;
}

export function saveDailyResearchStatus(status: Partial<DailyResearchStatus>) {
  ensureDataDir();
  try {
    const current = getDailyResearchStatus();
    const updated = { ...current, ...status };
    fs.writeFileSync(RESEARCH_STATUS_FILE, JSON.stringify(updated, null, 2), 'utf-8');
  } catch (e) {
    console.error('Error saving daily research status:', e);
  }
}

/**
 * Fetch a paper strictly from its own verified source record.
 * Never pairs a fetched title/URL with an unrelated summary, author, credential, or portrait.
 * Returns null if no verified source pair exists.
 */
export async function executeDailyResearchFetch(
  topicIndexOverride?: number
): Promise<HumanVerifiedResearchArticle | null> {
  ensureDataDir();
  const existingArticles = getDailyResearchArticles();

  if (CORE_RESEARCH_TOPICS.length === 0) {
    saveDailyResearchArticles(existingArticles);
    saveDailyResearchStatus({
      lastRunAt: new Date().toISOString(),
      nextScheduledRunAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      latestArticleTitle: existingArticles.length > 0 ? existingArticles[0].title : null,
      totalArticlesFetched: existingArticles.length,
    });
    return null;
  }

  const topicIdx =
    typeof topicIndexOverride === 'number'
      ? Math.abs(topicIndexOverride) % CORE_RESEARCH_TOPICS.length
      : existingArticles.length % CORE_RESEARCH_TOPICS.length;

  const topicSeed = CORE_RESEARCH_TOPICS[topicIdx];

  let liveFetched: FetchedArticleData | null = null;
  try {
    liveFetched = await fetchArticleMetadata(topicSeed.sampleUrl);
  } catch (err) {
    console.debug('Online fetcher notice:', err);
    return null;
  }

  if (
    !liveFetched ||
    liveFetched.wasFallback === true ||
    liveFetched.verifiedFields?.title !== true ||
    liveFetched.verifiedFields?.abstract !== true
  ) {
    return null;
  }

  const nowIso = new Date().toISOString();
  const articleId = `res_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

  const sourceAuthors =
    liveFetched.verifiedFields?.authors === true && Array.isArray(liveFetched.authors)
      ? liveFetched.authors.filter((a) => typeof a === 'string' && a.trim().length > 0).map((a) => a.trim())
      : [];

  const candidate: Record<string, any> = {
    id: articleId,
    url: liveFetched.url,
    title: liveFetched.title,
    subtitle: '',
    category: topicSeed.category,
    publishedDate: liveFetched.publishedDate || '',
    readTimeMinutes: liveFetched.readTimeMinutes,
    sourceCitation: {
      workTitle: liveFetched.title,
      publication: liveFetched.sourceCitation?.publication || '',
      yearOrDate: liveFetched.sourceCitation?.yearOrDate || '',
      ...(liveFetched.sourceCitation?.doiOrArchive
        ? { doiOrArchive: liveFetched.sourceCitation.doiOrArchive }
        : {}),
      copyrightNotice: '',
    },
    summary: liveFetched.summary,
    keyTakeaways: [],
    tags: [],
    content: [
      {
        heading: 'Abstract',
        body: [liveFetched.summary],
      },
    ],
    verifiedFields: {
      title: true,
      authors: sourceAuthors.length > 0,
      journal: Boolean(liveFetched.verifiedFields?.journal),
      publishedDate: Boolean(liveFetched.verifiedFields?.publishedDate),
      doi: Boolean(liveFetched.verifiedFields?.doi),
      abstract: true,
    },
    autoFetchedAt: nowIso,
    researchTopicCore: topicSeed.topic,
    sourceVerified: true,
    ...(sourceAuthors.length > 0 ? { authors: sourceAuthors } : {}),
  };

  const verifiedArticle = sanitizeVerifiedArticle(candidate);
  if (!verifiedArticle) {
    return null;
  }

  const updated = [
    verifiedArticle,
    ...existingArticles.filter((a) => normalizeText(a.url) !== normalizeText(verifiedArticle.url)),
  ];
  saveDailyResearchArticles(updated);

  saveDailyResearchStatus({
    lastRunAt: nowIso,
    nextScheduledRunAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    latestArticleTitle: verifiedArticle.title,
    totalArticlesFetched: updated.length,
  });

  return verifiedArticle;
}
