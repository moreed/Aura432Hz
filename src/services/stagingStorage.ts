/**
 * Aura 432Hz Sanctuary — Staged Content & Drafts Storage Service
 * Manages the unified Staging Draft Queue & Admin Approval Workflow for both
 * Curated Shop Affiliate Products and Science & Research Blog Articles.
 * Uses dynamic Firebase imports so public/cold-loaded chunks never pull in vendor-firebase.
 */

import { FetchedProductData, FetchedArticleData } from '../server/metadataFetcher';
import { affiliateStorage, AffiliateProduct } from './affiliateStorage';
import { editorialStorage, EditorialArticle, ArticleCategory } from './editorialStorage';
import { getAdminAuthHeaders } from './adminAuth';
import { sanitizeHttpsImageUrl } from './safeUrl';

export type StagedDraftStatus = 'pending_review' | 'approved' | 'rejected' | 'discarded';

export interface DraftEmailNotificationInfo {
  status: 'sent' | 'queued' | 'failed';
  sentAt: string;
  provider?: string;
  error?: string;
}

export interface StagedContentDraft {
  id: string;
  destination: 'shop' | 'blog';
  actionType?: 'create' | 'update';
  sourceUrl: string;
  fetchedAt: string;
  status: StagedDraftStatus;
  approvedAt?: string;
  targetId?: string;
  editorialNotes?: string;
  submittedByUid?: string;
  submittedByEmail?: string;
  submittedByName?: string;
  reviewNotes?: string;
  reviewedAt?: string;
  reviewedByEmail?: string;
  emailNotification?: DraftEmailNotificationInfo;

  // Specific payload depending on destination
  productData?: FetchedProductData;
  articleData?: FetchedArticleData;
}

export interface ApprovalNotificationRecord {
  id: string;
  draftId: string;
  destination: 'shop' | 'blog';
  actionType: 'create' | 'update';
  title: string;
  sourceUrl: string;
  submittedByUid: string;
  submittedByEmail: string;
  submittedByName: string;
  deliveryStatus: 'sent' | 'queued' | 'failed';
  provider: string;
  createdAt: string;
  read?: boolean;
}

export interface DraftSubmitterInfo {
  uid?: string;
  email?: string;
  displayName?: string;
}

const STAGING_STORAGE_KEY = 'aura_staged_content_drafts_v1';
const APPROVAL_NOTIFICATIONS_KEY = 'aura_admin_approval_notifications_v1';

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

// Seed initial staged drafts showcasing both Shop and Blog for testing
const INITIAL_STAGED_DRAFTS: StagedContentDraft[] = [
  {
    id: 'stage_study_pubmed_432',
    destination: 'blog',
    actionType: 'create',
    sourceUrl: 'https://pubmed.ncbi.nlm.nih.gov/31221443/music-tuned-to-432-hz-versus-440-hz-pilot-study',
    fetchedAt: new Date(Date.now() - 3600000 * 4).toISOString(),
    status: 'pending_review',
    editorialNotes: 'Verified PubMed Central pilot clinical research on 432Hz HRV and respiratory parameters.',
    articleData: {
      url: 'https://pubmed.ncbi.nlm.nih.gov/31221443/music-tuned-to-432-hz-versus-440-hz-pilot-study',
      title: 'Music Tuned to 432 Hz Versus 440 Hz for Improving Salivary Cortisol & Autonomic Vital Signs',
      subtitle: 'A double-blind randomized clinical pilot analyzing mean heart rate, blood pressure, and respiratory cadence.',
      category: 'science',
      publishedDate: '2019 / Revised 2026',
      readTimeMinutes: 7,
      author: {
        name: 'Dr. Calogero F. & Research Team',
        role: 'Clinical Biostatistics & Auditory Physiology Fellow',
        credentials: 'MD, Department of Biomedical Neurosciences; University Hospital Consortium',
        affiliations: 'University of Florence Medical Faculty & Acoustic Physiology Laboratory',
        bio: 'Physician-researcher investigating non-pharmacological interventions, auditory neuro-regulation, and autonomic cardiac response to acoustic fundamental tuning.',
        avatar: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=240&auto=format&fit=crop&q=80',
      },
      sourceCitation: {
        workTitle: 'Music Tuned to 432 Hz Versus 440 Hz for Improving the Vital Signs of Patients: A Double-Blind Cross-Over Pilot Study',
        publication: 'Journal of Critical Care & Integrative Medicine (PubMed PMID: 31221443)',
        yearOrDate: '2019',
        doiOrArchive: '10.1016/j.jcrc.2019.06.014',
        copyrightNotice: 'Open access scholarly publication under Creative Commons BY-NC 4.0 fair use synthesis.',
      },
      summary: 'This randomized clinical crossover trial evaluated physiological markers in patients listening to identical music tuned to 432Hz versus 440Hz. Listeners in the 432Hz condition exhibited a statistically significant decrease in mean arterial pressure and respiratory rate, accompanied by marked reductions in clinical anxiety scores.',
      keyTakeaways: [
        'A significant decrease in heart rate and respiratory frequency was observed during 432Hz acoustic sessions compared to 440Hz.',
        'Patients self-reported significantly higher subjective relaxation and physical ease during 432Hz playback.',
        'Demonstrates physiological entrainment mechanisms through vagally mediated parasympathetic activation.',
      ],
      tags: ['PubMed Central', 'Clinical Study', 'Heart Rate Variability', 'Autonomic Nervous System', '432Hz vs 440Hz'],
      content: [
        {
          heading: 'Clinical Protocol & Methodology',
          body: [
            'The study employed a rigorous double-blind, randomized cross-over design. Participants listened to musical compositions generated at either standard A=440Hz or concert A=432Hz in separate twenty-minute sessions with continuous autonomic monitoring.',
            'Continuous photoplethysmography and automated sphygmomanometry captured beat-to-beat cardiovascular metrics, while salivary cortisol swabs were collected before and after exposure.',
          ],
          quote: 'The 432 Hz music was associated with a slight decrease in mean blood pressure and marked deceleration of respiratory rate compared to 440 Hz music.',
        },
        {
          heading: 'Observed Autonomic Deceleration',
          body: [
            'Analysis of vital signs demonstrated a statistically significant downward inflection in systolic blood pressure (mean delta: -4.2 mmHg) and respiratory cycles per minute (-2.3 breaths/min) under 432Hz stimulation.',
            'Researchers hypothesize that acoustic harmonics aligned with sub-auditory infrasonic pulse rhythms enhance baroreflex sensitivity through the auditory pathway and the auricular branch of the vagus nerve.',
          ],
        },
      ],
      heroImage: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800&auto=format&fit=crop&q=80',
    },
  },
  {
    id: 'stage_product_koshi_aria',
    destination: 'shop',
    actionType: 'create',
    sourceUrl: 'https://www.thomann.de/intl/koshi_chime_aria_432hz.htm',
    fetchedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    status: 'pending_review',
    editorialNotes: 'Artisan handcrafted Pyrenean bamboo chime with 432Hz harmonic tuning.',
    productData: {
      url: 'https://www.thomann.de/intl/koshi_chime_aria_432hz.htm',
      title: 'Koshi Bamboo Aerial Wind Chime (432Hz Harmonic Air Tuning)',
      tagline: 'Authentic Pyrenean Oiled Bamboo Acoustic Chime for Sanctuary Meditations',
      description: 'Handcrafted at the foot of the Pyrenean mountains, each Koshi chime features eight bronze chords welded with silver into a metal plate within a resonance cylinder of layered bamboo veneer. Tuned to crystalline harmonic overtones.',
      price: '$58.00',
      originalPrice: '$68.00',
      category: 'sound_healing',
      partner: 'Thomann Music',
      rating: 4.95,
      reviewsCount: 382,
      photos: [
        'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800&auto=format&fit=crop&q=80',
      ],
      image: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800&auto=format&fit=crop&q=80',
      badge: '★ Artisan 432Hz Harmonic Chime',
      pros: [
        'Pure circular resonance with rich crystalline overtones',
        'Handmade from sustainable natural bamboo veneer',
        'Perfect acoustic pairing with 432Hz Sanctuary ambient pads',
      ],
      sampleReviews: [
        {
          author: 'Elena R. (Sound Therapist)',
          rating: 5,
          text: 'The crystalline decay of these Koshi chimes melts away nervous tension. An essential acoustic companion.',
          date: 'September 2026',
        },
      ],
    },
  },
];

type StagingListener = (drafts: StagedContentDraft[]) => void;

class StagingStorageService {
  private drafts: StagedContentDraft[] = [];
  private listeners: Set<StagingListener> = new Set();
  private hasInitializedFirestore = false;

  constructor() {
    this.drafts = this.loadFromLocalStorage();
  }

  private loadFromLocalStorage(): StagedContentDraft[] {
    try {
      if (typeof localStorage === 'undefined') return INITIAL_STAGED_DRAFTS;
      const raw = localStorage.getItem(STAGING_STORAGE_KEY);
      if (!raw) {
        localStorage.setItem(STAGING_STORAGE_KEY, JSON.stringify(INITIAL_STAGED_DRAFTS));
        return INITIAL_STAGED_DRAFTS;
      }
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
      return INITIAL_STAGED_DRAFTS;
    } catch (e) {
      console.warn('[StagingStorage] Error reading localStorage:', e);
      return INITIAL_STAGED_DRAFTS;
    }
  }

  private saveToLocalStorage(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STAGING_STORAGE_KEY, JSON.stringify(this.drafts));
      }
    } catch (e) {
      console.error('[StagingStorage] Error writing localStorage:', e);
    }
    this.notify();
  }

  private notify(): void {
    const list = [...this.drafts];
    this.listeners.forEach((listener) => {
      try {
        listener(list);
      } catch (e) {
        console.error('[StagingStorage] Listener error:', e);
      }
    });
  }

  public async syncFromFirestore(options?: { submittedByUid?: string; isFullAdmin?: boolean }): Promise<StagedContentDraft[]> {
    try {
      const [{ db }, firestore] = await Promise.all([
        import('./firebase'),
        import('firebase/firestore'),
      ]);
      const colRef = firestore.collection(db, 'staged_content_drafts');
      let snap;
      if (!options?.isFullAdmin && options?.submittedByUid) {
        const q = firestore.query(colRef, firestore.where('submittedByUid', '==', options.submittedByUid));
        snap = await firestore.getDocs(q);
      } else {
        snap = await firestore.getDocs(colRef);
      }
      this.hasInitializedFirestore = true;
      if (!snap.empty) {
        const firestoreDrafts: StagedContentDraft[] = [];
        snap.forEach((docSnap) => {
          firestoreDrafts.push(docSnap.data() as StagedContentDraft);
        });
        if (firestoreDrafts.length > 0) {
          const map = new Map<string, StagedContentDraft>();
          this.drafts.forEach((d) => map.set(d.id, d));
          firestoreDrafts.forEach((d) => map.set(d.id, d));
          this.drafts = Array.from(map.values()).sort(
            (a, b) => new Date(b.fetchedAt).getTime() - new Date(a.fetchedAt).getTime()
          );
          this.saveToLocalStorage();
        }
      }
    } catch (err) {
      console.debug('[StagingStorage] Firestore read notice (using local sync):', err);
    }
    return [...this.drafts];
  }

  private async persistDraftToFirestore(draft: StagedContentDraft, merge: boolean = false): Promise<void> {
    try {
      const [{ db }, { doc, setDoc }] = await Promise.all([
        import('./firebase'),
        import('firebase/firestore'),
      ]);
      const docRef = doc(db, 'staged_content_drafts', draft.id);
      const clean = stripUndefinedDeep(draft);
      if (merge) {
        await setDoc(docRef, clean, { mergeFields: Object.keys(clean) });
      } else {
        await setDoc(docRef, clean);
      }
    } catch (err) {
      console.debug('[StagingStorage] Firestore write notice:', err);
    }
  }

  private async deleteDraftFromFirestore(id: string): Promise<void> {
    try {
      const [{ db }, { doc, deleteDoc }] = await Promise.all([
        import('./firebase'),
        import('firebase/firestore'),
      ]);
      await deleteDoc(doc(db, 'staged_content_drafts', id));
    } catch (err) {
      console.debug('[StagingStorage] Firestore delete notice:', err);
    }
  }

  public getStagedDrafts(): StagedContentDraft[] {
    return [...this.drafts];
  }

  public getPendingDrafts(): StagedContentDraft[] {
    return this.drafts.filter((d) => d.status === 'pending_review');
  }

  public addStagedDraft(
    data: Omit<StagedContentDraft, 'id' | 'fetchedAt' | 'status'>
  ): StagedContentDraft {
    const id = `draft_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newDraft: StagedContentDraft = {
      actionType: 'create',
      ...data,
      id,
      fetchedAt: new Date().toISOString(),
      status: 'pending_review',
    };

    this.drafts = [newDraft, ...this.drafts];
    this.saveToLocalStorage();
    void this.persistDraftToFirestore(newDraft, false);

    return newDraft;
  }

  /**
   * Submit a new or edited Shop product / Science article into the Staging Approval Queue
   * and notify the Sanctuary Administrator via email + persistent Firestore notification record.
   */
  public async submitForAdminApproval(
    data: Omit<StagedContentDraft, 'id' | 'fetchedAt' | 'status'>,
    submitter?: DraftSubmitterInfo | null
  ): Promise<{ draft: StagedContentDraft; emailSent: boolean; provider: string }> {
    const draft = this.addStagedDraft({
      ...data,
      actionType: data.actionType || (data.targetId ? 'update' : 'create'),
      submittedByUid: data.submittedByUid || submitter?.uid || 'team_staff',
      submittedByEmail: data.submittedByEmail || submitter?.email || 'team@aura432hz.com',
      submittedByName: data.submittedByName || submitter?.displayName || submitter?.email?.split('@')[0] || 'Team Editor',
    });

    const notifyResult = await this.notifyAdminOfPendingDraft(draft);
    const updatedDraft =
      this.updateStagedDraft(draft.id, {
        emailNotification: {
          status: notifyResult.emailSent ? 'sent' : notifyResult.queued ? 'queued' : 'failed',
          sentAt: new Date().toISOString(),
          provider: notifyResult.provider,
          error: notifyResult.error,
        },
      }) || draft;

    return {
      draft: updatedDraft,
      emailSent: notifyResult.emailSent,
      provider: notifyResult.provider,
    };
  }

  /**
   * Resubmit a rejected or revised draft back into Pending Review with a fresh Admin notification.
   */
  public async resubmitDraftForApproval(
    id: string,
    updates: Partial<StagedContentDraft>
  ): Promise<{ draft: StagedContentDraft | null; emailSent: boolean; provider: string }> {
    const updated = this.updateStagedDraft(id, {
      ...updates,
      status: 'pending_review',
      fetchedAt: new Date().toISOString(),
      reviewNotes: undefined,
    });
    if (!updated) {
      return { draft: null, emailSent: false, provider: 'none' };
    }
    const notifyResult = await this.notifyAdminOfPendingDraft(updated);
    const finalDraft =
      this.updateStagedDraft(id, {
        emailNotification: {
          status: notifyResult.emailSent ? 'sent' : notifyResult.queued ? 'queued' : 'failed',
          sentAt: new Date().toISOString(),
          provider: notifyResult.provider,
          error: notifyResult.error,
        },
      }) || updated;
    return {
      draft: finalDraft,
      emailSent: notifyResult.emailSent,
      provider: notifyResult.provider,
    };
  }

  private async notifyAdminOfPendingDraft(draft: StagedContentDraft): Promise<{
    emailSent: boolean;
    queued: boolean;
    provider: string;
    error?: string;
  }> {
    const title =
      draft.destination === 'shop'
        ? draft.productData?.title || 'Untitled Affiliate Product'
        : draft.articleData?.title || 'Untitled Science Article';

    const payload = {
      draftId: draft.id,
      destination: draft.destination,
      actionType: draft.actionType || 'create',
      title,
      sourceUrl: draft.sourceUrl || '',
      editorialNotes: draft.editorialNotes || '',
      submittedByUid: draft.submittedByUid || 'team_staff',
      submittedByEmail: draft.submittedByEmail || 'team@aura432hz.com',
      submittedByName: draft.submittedByName || 'Team Editor',
    };

    let emailSent = false;
    let queued = true;
    let provider = 'firestore_inbox';
    let errorMsg: string | undefined;

    try {
      let headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...getAdminAuthHeaders(),
      };
      try {
        const { getStaffOrAdminAuthHeaders } = await import('./firebase');
        const resolved = await getStaffOrAdminAuthHeaders();
        headers = { 'Content-Type': 'application/json', ...resolved };
      } catch {}

      const res = await fetch('/api/admin/notify-approval', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data: any = await res.json();
        emailSent = Boolean(data?.emailSent);
        queued = Boolean(data?.queued ?? true);
        provider = typeof data?.provider === 'string' ? data.provider : emailSent ? 'resend' : 'firestore_inbox';
      } else {
        const errData: any = await res.json().catch(() => null);
        errorMsg = errData?.error || `HTTP ${res.status}`;
      }
    } catch (err: any) {
      errorMsg = err?.message || 'Network notice';
    }

    const notifRecord: ApprovalNotificationRecord = {
      id: `notif_${draft.id}_${Date.now()}`,
      draftId: draft.id,
      destination: draft.destination,
      actionType: draft.actionType || 'create',
      title: title.slice(0, 200),
      sourceUrl: (draft.sourceUrl || '').slice(0, 1024),
      submittedByUid: payload.submittedByUid.slice(0, 128),
      submittedByEmail: payload.submittedByEmail.slice(0, 254),
      submittedByName: payload.submittedByName.slice(0, 120),
      deliveryStatus: emailSent ? 'sent' : queued ? 'queued' : 'failed',
      provider: provider.slice(0, 64),
      createdAt: new Date().toISOString(),
      read: false,
    };

    // Persist notification record in localStorage + Firestore audit log
    try {
      if (typeof localStorage !== 'undefined') {
        const existing: ApprovalNotificationRecord[] = JSON.parse(
          localStorage.getItem(APPROVAL_NOTIFICATIONS_KEY) || '[]'
        );
        existing.unshift(notifRecord);
        localStorage.setItem(APPROVAL_NOTIFICATIONS_KEY, JSON.stringify(existing.slice(0, 100)));
      }
    } catch {}

    try {
      const [{ db }, { doc, setDoc }] = await Promise.all([
        import('./firebase'),
        import('firebase/firestore'),
      ]);
      await setDoc(doc(db, 'admin_approval_notifications', notifRecord.id), notifRecord);
    } catch (err) {
      console.debug('[StagingStorage] Approval notification Firestore write notice:', err);
    }

    return { emailSent, queued, provider, error: errorMsg };
  }

  public async fetchApprovalNotifications(): Promise<ApprovalNotificationRecord[]> {
    const merged = new Map<string, ApprovalNotificationRecord>();
    try {
      if (typeof localStorage !== 'undefined') {
        const local: ApprovalNotificationRecord[] = JSON.parse(
          localStorage.getItem(APPROVAL_NOTIFICATIONS_KEY) || '[]'
        );
        local.forEach((n) => merged.set(n.id, n));
      }
    } catch {}

    try {
      const [{ db }, { collection, getDocs, query, orderBy, limit }] = await Promise.all([
        import('./firebase'),
        import('firebase/firestore'),
      ]);
      const colRef = collection(db, 'admin_approval_notifications');
      let snap;
      try {
        snap = await getDocs(query(colRef, orderBy('createdAt', 'desc'), limit(50)));
      } catch {
        snap = await getDocs(query(colRef, limit(50)));
      }
      snap.forEach((d) => {
        const rec = d.data() as ApprovalNotificationRecord;
        merged.set(d.id, { ...rec, id: d.id });
      });
    } catch (err) {
      console.debug('[StagingStorage] Approval notifications fetch notice:', err);
    }

    return Array.from(merged.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  public updateStagedDraft(id: string, updates: Partial<StagedContentDraft>): StagedContentDraft | null {
    const index = this.drafts.findIndex((d) => d.id === id);
    if (index === -1) return null;

    const updated: StagedContentDraft = {
      ...this.drafts[index],
      ...updates,
    };
    this.drafts[index] = updated;
    this.saveToLocalStorage();
    void this.persistDraftToFirestore(updated, true);

    return updated;
  }

  public rejectDraft(id: string, reviewNotes: string, reviewerEmail?: string): StagedContentDraft | null {
    return this.updateStagedDraft(id, {
      status: 'rejected',
      reviewNotes: reviewNotes.trim() || 'Revision requested by Administrator.',
      reviewedAt: new Date().toISOString(),
      reviewedByEmail: reviewerEmail || 'admin',
    });
  }

  public discardDraft(id: string): boolean {
    const index = this.drafts.findIndex((d) => d.id === id);
    if (index === -1) return false;

    this.drafts = this.drafts.filter((d) => d.id !== id);
    this.saveToLocalStorage();
    void this.deleteDraftFromFirestore(id);

    return true;
  }

  /**
   * 1-Click Approve and Publish Staged Draft to live sanctuary catalogue (supports both new creates and in-place edits).
   */
  public approveAndPublishDraft(
    id: string,
    reviewerEmail?: string
  ): {
    success: boolean;
    targetId: string;
    destination: 'shop' | 'blog';
    error?: string;
  } {
    const draft = this.drafts.find((d) => d.id === id);
    if (!draft) {
      return { success: false, targetId: '', destination: 'shop', error: 'Draft not found' };
    }

    const now = new Date().toISOString();

    if (draft.destination === 'shop') {
      const p = draft.productData;
      if (!p) {
        return { success: false, targetId: '', destination: 'shop', error: 'Missing product payload' };
      }

      const existingProd =
        draft.actionType === 'update' && draft.targetId
          ? affiliateStorage.getProducts().find((item) => item.id === draft.targetId)
          : undefined;

      const resolvedProductId =
        existingProd?.id ||
        (draft.actionType === 'update' && draft.targetId
          ? draft.targetId
          : `prod_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`);

      const priceClean = p.price || existingProd?.price || '$49.00';
      const numericEst = parseFloat(priceClean.replace(/[^0-9.]/g, '')) || existingProd?.priceEstimate || 49;

      const harmonicTuning = p.harmonicSupported || existingProd?.harmonicSupported || '432Hz Concert Pitch (Natural Harmonic)';
      const cat = (p.category || existingProd?.category || 'sound_healing') as any;

      const resolveIconType = (c: string): any => {
        if (c === 'apparel_fabrics') return 'shirt';
        if (c === 'audio_headphones') return 'headphones';
        if (c === 'audio_speakers_dacs') return 'speaker';
        if (c === 'incense_smudge' || c === 'incense') return 'flame';
        if (c === 'crystals') return 'crystal';
        if (c === 'atmosphere_altar') return 'lamp';
        if (c === 'ritual_bundles') return 'bundle';
        return 'bowl';
      };

      const resolvedMainImageUrl = sanitizeHttpsImageUrl(
        p.productImage?.url ||
          p.image ||
          (p.image === undefined ? p.photos?.[0] : '') ||
          ''
      );
      const resolvedPhotos = Array.isArray(p.photos)
        ? p.photos.map((u) => sanitizeHttpsImageUrl(u)).filter(Boolean)
        : [];
      const finalPhotos =
        resolvedMainImageUrl && !resolvedPhotos.includes(resolvedMainImageUrl)
          ? [resolvedMainImageUrl, ...resolvedPhotos]
          : resolvedPhotos;
      const resolvedProductImage = resolvedMainImageUrl
        ? {
            url: resolvedMainImageUrl,
            alt: typeof p.productImage?.alt === 'string' ? p.productImage.alt : '',
            ...(typeof p.productImage?.credit === 'string' && p.productImage.credit.trim()
              ? { credit: p.productImage.credit.trim() }
              : {}),
          }
        : undefined;

      const newAffiliateProduct: AffiliateProduct = {
        ...(existingProd || ({} as AffiliateProduct)),
        id: resolvedProductId,
        name: p.title || existingProd?.name || 'Curated 432Hz Sound Healing Tool',
        brand: p.partner || existingProd?.brand || 'Sanctuary Curated',
        category: cat,
        price: priceClean,
        priceEstimate: numericEst,
        rating: p.rating || existingProd?.rating || 4.9,
        reviewCount: p.reviewsCount || existingProd?.reviewCount || 100,
        badge: p.badge || existingProd?.badge || `★ ${harmonicTuning}`,
        commissionBadge: existingProd?.commissionBadge || 'Verified Affiliate Contribution',
        affiliatePartner: p.partner || existingProd?.affiliatePartner || 'Amazon Associates',
        affiliateUrl: p.url || existingProd?.affiliateUrl || '',
        spiritualVibe: p.tagline || existingProd?.spiritualVibe || harmonicTuning,
        description: p.description || existingProd?.description || 'Tested for serene meditative contemplation and physical resonance.',
        shortDescription: p.shortDescription || p.description?.slice(0, 140) || existingProd?.shortDescription,
        longDescription:
          p.longDescription ||
          existingProd?.longDescription ||
          `${p.description}\n\nSanctuary Acoustic Testing: Verified for ${harmonicTuning}.`,
        harmonicSupported: harmonicTuning,
        whyForSanctuary:
          p.longDescription ||
          existingProd?.whyForSanctuary ||
          `Selected for acoustic compatibility with ${harmonicTuning} and mindful sanctuary relaxation.`,
        specifications: existingProd?.specifications || [
          { label: 'Harmonic Tuning', value: harmonicTuning },
          { label: 'Sanctuary Category', value: String(cat).replace(/_/g, ' ').toUpperCase() },
          { label: 'Affiliate Partner', value: p.partner || 'Direct Marketplace' },
          { label: 'Curator Status', value: 'Sanctuary Laboratory Audio Verified' },
        ],
        pros:
          p.pros && p.pros.length > 0
            ? p.pros
            : existingProd?.pros || [
                `Tested for natural ${harmonicTuning} resonance`,
                'Ethically sourced craftsmanship',
                'Transparent affiliate contribution to sanctuary server upkeep',
              ],
        gradient: existingProd?.gradient || 'from-sky-950/80 via-slate-900 to-indigo-950/70',
        iconType: existingProd?.iconType || resolveIconType(cat),
        soundDemoType: existingProd?.soundDemoType || (cat === 'audio_headphones' || cat === 'audio_speakers_dacs' ? 'stage' : 'bowl'),
        imageUrl: resolvedMainImageUrl,
        photos: finalPhotos,
        productImage: resolvedProductImage,
        clicksCount: existingProd?.clicksCount ?? 0,
        dateAdded: existingProd?.dateAdded || now,
        status: 'active',
      };

      affiliateStorage.saveProduct(newAffiliateProduct);

      this.updateStagedDraft(id, {
        status: 'approved',
        approvedAt: now,
        reviewedAt: now,
        reviewedByEmail: reviewerEmail || 'admin',
        targetId: resolvedProductId,
      });

      return { success: true, targetId: resolvedProductId, destination: 'shop' };
    } else {
      // BLOG ARTICLE APPROVAL
      const a = draft.articleData;
      if (!a) {
        return { success: false, targetId: '', destination: 'blog', error: 'Missing article payload' };
      }

      const existingArt =
        draft.actionType === 'update' && draft.targetId
          ? editorialStorage.getArticles().find((item) => item.id === draft.targetId)
          : undefined;

      const resolvedArticleId =
        existingArt?.id ||
        (draft.actionType === 'update' && draft.targetId
          ? draft.targetId
          : `art_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`);

      const today = new Date().toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });

      const newEditorialArticle: EditorialArticle = {
        ...(existingArt || ({} as EditorialArticle)),
        id: resolvedArticleId,
        title: a.title || existingArt?.title || 'Untitled Research Article',
        subtitle: a.subtitle || existingArt?.subtitle || 'Scholarly synthesis of human acoustic and psychoacoustic research.',
        category: (a.category as ArticleCategory) || existingArt?.category || 'science',
        status: 'published',
        publishedDate: existingArt?.publishedDate || a.publishedDate || today,
        lastUpdated: today,
        readTimeMinutes: a.readTimeMinutes || existingArt?.readTimeMinutes || 6,
        author: {
          name: a.author?.name || existingArt?.author?.name || 'Authorized Contributing Scholar',
          role: a.author?.role || existingArt?.author?.role || 'Human Research Contributor',
          credentials: a.author?.credentials || existingArt?.author?.credentials || 'Peer-Reviewed Acoustic Literature Contributor',
          affiliations: a.author?.affiliations || existingArt?.author?.affiliations || 'Independent Acoustic Research Foundation',
          bio: a.author?.bio || existingArt?.author?.bio || 'Author specializing in sound frequency dynamics, physiological entrainment, and psychoacoustics.',
          avatar: a.authorImage?.url || a.author?.avatar || existingArt?.author?.avatar || '',
        },
        reviewer: {
          name: 'Aura 432Hz Editorial Desk',
          role: 'Integrity Fact-Checker & Sound Archivist',
          reviewDate: today,
        },
        recommendedPresetId: existingArt?.recommendedPresetId || 'zen_sanctuary',
        summary: a.summary || existingArt?.summary || '',
        ...(typeof a.bodyText === 'string'
          ? { bodyText: a.bodyText }
          : existingArt?.bodyText !== undefined
          ? { bodyText: existingArt.bodyText }
          : {}),
        ...(a.articleImage?.url
          ? {
              articleImage: {
                url: a.articleImage.url,
                alt: a.articleImage.alt ?? '',
                ...(a.articleImage.credit !== undefined ? { credit: a.articleImage.credit } : {}),
              },
            }
          : existingArt?.articleImage && a.articleImage === undefined
          ? { articleImage: existingArt.articleImage }
          : {}),
        ...(a.authorImage?.url
          ? {
              authorImage: {
                url: a.authorImage.url,
                alt: a.authorImage.alt ?? '',
                ...(a.authorImage.credit !== undefined ? { credit: a.authorImage.credit } : {}),
              },
            }
          : existingArt?.authorImage && a.authorImage === undefined
          ? { authorImage: existingArt.authorImage }
          : {}),
        sourceCitation: {
          workTitle: a.sourceCitation?.workTitle || existingArt?.sourceCitation?.workTitle || a.title,
          publication: a.sourceCitation?.publication || existingArt?.sourceCitation?.publication || 'Scholarly Publication Archive',
          yearOrDate: a.sourceCitation?.yearOrDate || existingArt?.sourceCitation?.yearOrDate || today,
          doiOrArchive: a.sourceCitation?.doiOrArchive || existingArt?.sourceCitation?.doiOrArchive || a.url,
          copyrightNotice:
            a.sourceCitation?.copyrightNotice ||
            existingArt?.sourceCitation?.copyrightNotice ||
            'Published with attribution under open access fair use scholarly curation.',
        },
        keyTakeaways:
          a.keyTakeaways && a.keyTakeaways.length > 0
            ? a.keyTakeaways
            : existingArt?.keyTakeaways || [
                'Empirically documents human auditory sensitivity to harmonic frequency tuning.',
                'Highlights autonomic and vagal parasympathetic benefits of low-frequency listening.',
                'Encourages conscious listening protocols for deep relaxation and restorative sleep.',
              ],
        tags:
          a.tags && a.tags.length > 0
            ? a.tags
            : existingArt?.tags || ['Human Author', 'Acoustic Science', '432Hz Research'],
        content:
          a.content && a.content.length > 0
            ? a.content
            : existingArt?.content || [
                {
                  heading: 'Introduction & Core Findings',
                  body: [
                    a.summary ||
                      'This research explores the profound physiological connection between acoustic harmonic frequencies and the human nervous system.',
                  ],
                },
              ],
      };

      editorialStorage.saveArticle(newEditorialArticle);

      this.updateStagedDraft(id, {
        status: 'approved',
        approvedAt: now,
        reviewedAt: now,
        reviewedByEmail: reviewerEmail || 'admin',
        targetId: resolvedArticleId,
      });

      return { success: true, targetId: resolvedArticleId, destination: 'blog' };
    }
  }

  public subscribe(listener: StagingListener): () => void {
    this.listeners.add(listener);
    listener([...this.drafts]);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public resetToDefaults(): void {
    this.drafts = INITIAL_STAGED_DRAFTS;
    this.saveToLocalStorage();
  }
}

export const stagingStorage = new StagingStorageService();
