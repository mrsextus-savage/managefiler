import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Locale } from "../types/media";

const LOCALE_STORAGE_KEY = "folio-locale-v1";

export function loadInitialLocale(): Locale {
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === "cs" || saved === "en") return saved;
  } catch {
    // Ignore storage read errors
  }
  return "cs";
}

export interface Translations {
  appTitle: string;
  navPreview3d: string;
  navLibrary: string;
  navTriage: string;
  navDuplicates: string;
  navEditor: string;
  navImport: string;
  navTransfer: string;
  addMedia: string;
  toggleSidebar: string;
  collections: string;
  views: string;
  albums: string;
  allMedia: string;
  timeline: string;
  timelineByDate: string;
  expandYear: string;
  collapseYear: string;
  noTimelineDates: string;
  unassigned: string;
  picks: string;
  favorites: string;
  videos: string;
  archive: string;
  newAlbum: string;
  albumNamePlaceholder: string;
  noAlbumsYet: string;
  removeAlbumConfirm: string;
  delete: string;
  cancel: string;
  dragHint: string;
  searchPlaceholder: string;
  matchButton: string;
  clearSearch: string;
  densityCompact: string;
  densityStandard: string;
  densityLarge: string;
  aspectFit: string;
  aspectSquare: string;
  sortNewest: string;
  sortOldest: string;
  sortName: string;
  sortSize: string;
  sortSimilarity: string;
  sortCamera: string;
  sortAperture: string;
  sortIso: string;
  exifFilterButton: string;
  exifFilterHeading: string;
  exifFilterReset: string;
  exifFilterMakeLabel: string;
  exifFilterAllMakes: string;
  exifFilterApertureLabel: string;
  exifFilterAllApertures: string;
  exifApertureWide: string;
  exifApertureFast: string;
  exifApertureMid: string;
  exifApertureNarrow: string;
  exifApertureExactGroup: string;
  exifFilterIsoLabel: string;
  exifFilterAllIso: string;
  exifIsoLow: string;
  exifIsoMid: string;
  exifIsoHigh: string;
  exifIsoVeryHigh: string;
  exifFilterUnknown: string;
  exifFilterSortLabel: string;
  exifFilterNoDataNote: string;
  exifFilterScanning: (count: number) => string;
  exifFilterActivePrefix: string;
  selectAll: string;
  deselectAll: string;
  indexing: (count: number) => string;
  itemCount: (count: number) => string;
  similarToPrefix: string;
  rankedForPrefix: string;
  clearMatch: string;
  retry: string;
  selectedCount: (count: number) => string;
  pickAction: string;
  favoriteAction: string;
  archiveAction: string;
  addToAlbumPlaceholder: string;
  wrapInVault: string;
  confirmDeleteQuestion: string;
  confirm: string;
  clear: string;
  emptyDarkroomTitle: string;
  emptyNoMatchTitle: string;
  emptyCollectionTitle: string;
  emptyDarkroomBody: string;
  emptyCollectionBody: string;
  tilePick: string;
  tileArchived: string;
  tileSimilar: string;
  tileInspect: string;
  matchSuffix: string;
  // Triage
  triageExit: string;
  triageEmptyTitle: string;
  triageEmptyBody: string;
  backToLibrary: string;
  findSimilar: string;
  exifButton: string;
  hideInspector: string;
  showInspector: string;
  previousItem: string;
  nextItem: string;
  loadingPreview: string;
  decisionHeading: string;
  inboxStatus: string;
  favorited: string;
  markFavorite: string;
  dimensions: string;
  fileSize: string;
  duration: string;
  captured: string;
  filename: string;
  titleLabel: string;
  tagsLabel: string;
  tagsPlaceholder: string;
  notesLabel: string;
  notesPlaceholder: string;
  albumsHeading: string;
  createAlbumsHint: string;
  deletePermanentQuestion: string;
  deleteItem: string;
  triageLegend: string;
  triageEscLegend: string;
  // EXIF Modal
  copyButton: string;
  copiedButton: string;
  readingExif: string;
  noExifVideo: string;
  noExifImage: string;
  shutterSpeed: string;
  aperture: string;
  iso: string;
  focalLength: string;
  cameraAndCapture: string;
  imageAndFile: string;
  captureDate: string;
  camera: string;
  lens: string;
  exposureProgram: string;
  exposureBias: string;
  meteringMode: string;
  whiteBalance: string;
  flash: string;
  gpsCoords: string;
  format: string;
  aspectRatio: string;
  colorSpace: string;
  orientation: string;
  software: string;
  imported: string;
  exifEscHint: string;
  done: string;
  // Duplicates
  duplicatesTitle: string;
  duplicatesSubtitle: (indexed: number, active: number) => string;
  matchThreshold: string;
  indexPendingCount: (count: number) => string;
  clusterTitle: (index: number) => string;
  clusterMeta: (count: number, pct: string) => string;
  keepBestArchiveOthers: string;
  suggestedBest: string;
  picked: string;
  keep: string;
  noClustersNeedIndexTitle: string;
  noClustersTitle: string;
  noClustersNeedIndexBody: string;
  noClustersBody: (pct: string) => string;
  indexPendingButton: string;
  // Import & Export
  importTitle: string;
  importSubtitle: string;
  totalMedia: string;
  photosAndVideos: (photos: number, videos: number) => string;
  indexedForSearch: string;
  estimatedSize: string;
  addPhotosVideos: string;
  dropzoneTitle: string;
  dropzoneSub: string;
  visualSearchIndex: string;
  indexPendingDesc: (count: number) => string;
  indexReadyDesc: string;
  upToDate: string;
  exportWorkspaceTitle: string;
  exportWorkspaceDesc: string;
  includeThumbs: string;
  exportJsonBackup: string;
  importBackupTitle: string;
  importBackupDesc: string;
  modeMerge: string;
  modeReplace: string;
  chooseJsonBackup: string;
  starterSamplesTitle: string;
  starterSamplesDesc: (count: number) => string;
  confirmClear: string;
  clearSamplePhotos: string;
  languageLabel: string;
  languageHint: string;
  // Transfer / Vault
  transferTitle: string;
  transferSubtitle: string;
  tabWrap: string;
  tabUnlock: string;
  stepSelectFiles: string;
  filterAllAlbums: string;
  selectionSummary: (count: number, size: string) => string;
  noMediaToWrap: string;
  stepProtection: string;
  vaultNameLabel: string;
  passwordLabel: string;
  passwordConfirmLabel: string;
  passwordPlaceholder: string;
  passwordMismatch: string;
  passwordWeak: string;
  passwordFair: string;
  passwordStrong: string;
  includeHintToggle: string;
  hintPlaceholder: string;
  optStripExif: string;
  optStripExifDesc: string;
  optChecksums: string;
  optChecksumsDesc: string;
  optExpiry: string;
  optExpiryDesc: string;
  optKeyfile: string;
  optKeyfileDesc: string;
  generateKeyfile: string;
  downloadKeyfile: string;
  uploadKeyfile: string;
  keyfileReady: (name: string) => string;
  keyfileRequiredError: string;
  buildVaultButton: string;
  buildingVault: string;
  vaultReadyTitle: string;
  vaultFingerprint: string;
  vaultProtectedWith: string;
  routesTitle: string;
  routeDownloadTitle: string;
  routeDownloadDesc: string;
  routeDownloadBtn: string;
  routeShareTitle: string;
  routeShareDesc: string;
  routeShareBtn: string;
  routeShareUnsupported: string;
  routeEndpointTitle: string;
  routeEndpointDesc: string;
  endpointUrlPlaceholder: string;
  endpointTokenPlaceholder: string;
  endpointMethodLabel: string;
  endpointHttpWarning: string;
  endpointPushBtn: string;
  endpointPushing: string;
  endpointPushSuccess: (status: number) => string;
  routeCurlTitle: string;
  routeCurlDesc: string;
  copyCommandBtn: string;
  unlockDropTitle: string;
  unlockDropSub: string;
  unlockHeaderTitle: string;
  unlockRequiresKeyfile: string;
  unlockHasExpiry: string;
  unlockHintLabel: string;
  unlockPasswordLabel: string;
  unlockKeyfileLabel: string;
  unlockBtn: string;
  unlockingBtn: string;
  unlockExpiredError: (date: string) => string;
  unlockFilesTitle: (count: number) => string;
  integrityVerified: string;
  integrityFailed: string;
  integritySkipped: string;
  downloadFile: string;
  importToLibrary: string;
  importedToLibrary: (count: number) => string;
  invalidVaultFile: string;
  globalDropTitle: string;
  globalDropSub: string;
  loadingWorkspace: string;
  undo: string;
  dismiss: string;
  dateLocale: string;
  // Studio Editor & Converter
  editInStudio: string;
  studioEmptyTitle: string;
  studioEmptyBody: string;
  studioOpenLocal: string;
  studioSwitchMedia: string;
  studioTabEnhance: string;
  studioTabDesign: string;
  studioTabConvert: string;
  studioPresets: string;
  studioPresetOriginal: string;
  studioPresetAuto: string;
  studioPresetVivid: string;
  studioPresetMoody: string;
  studioPresetGolden: string;
  studioPresetFilm: string;
  studioPresetBw: string;
  studioPresetCrisp: string;
  studioPresetClarendon: string;
  studioPresetGingham: string;
  studioPresetMoon: string;
  studioPresetLark: string;
  studioPresetJuno: string;
  studioPresetAden: string;
  studioPresetValencia: string;
  studioPresetTealOrange: string;
  studioPresetTechnicolor: string;
  studioPresetPolaroid: string;
  studioPresetCyberpunk: string;
  studioPresetNoir: string;
  studioPresetKodachrome: string;
  studioPresetSuper8: string;
  studioClarity: string;
  studioDepthTexture: string;
  studioResetAll: string;
  studioBeforeAfter: string;
  studioOriginalLabel: string;
  studioEnhancedLabel: string;
  studioBrightness: string;
  studioContrast: string;
  studioSaturation: string;
  studioWarmth: string;
  studioExposure: string;
  studioFade: string;
  studioSharpen: string;
  studioBlur: string;
  studioVignette: string;
  studioGrain: string;
  studioGrayscale: string;
  studioSepia: string;
  studioTransform: string;
  studioRotateLeft: string;
  studioRotateRight: string;
  studioFlipH: string;
  studioFlipV: string;
  studioCropAspect: string;
  studioAspectOriginal: string;
  studioFrameBorder: string;
  studioBorderWidth: string;
  studioBorderColor: string;
  studioWatermark: string;
  studioWatermarkPlaceholder: string;
  studioWatermarkPos: string;
  studioPosBR: string;
  studioPosBL: string;
  studioPosTR: string;
  studioPosTL: string;
  studioPosCenter: string;
  studioWatermarkSize: string;
  studioWatermarkOpacity: string;
  studioWatermarkColor: string;
  studioConvertImageTitle: string;
  studioConvertVideoTitle: string;
  studioOutputFormat: string;
  studioQuality: string;
  studioResolution: string;
  studioResOriginal: string;
  studioResCustom: string;
  studioWidth: string;
  studioHeight: string;
  studioLockAspect: string;
  studioEstimatedSize: string;
  studioVideoFps: string;
  studioVideoBitrate: string;
  studioVideoTrim: string;
  studioTrimStart: string;
  studioTrimEnd: string;
  studioKeepAudio: string;
  studioDownloadBtn: string;
  studioSaveCopyBtn: string;
  studioConverting: string;
  studioCancelConvert: string;
  studioExportSuccess: (name: string) => string;
  studioSavedToLibrary: (name: string) => string;
  studioVideoUnsupported: string;
  studioVideoNote: string;
  studioSourceMeta: string;
  studioOutputMeta: string;
  studioRenderFailed: string;
  studioImageOnlyWarning: string;
  // Glass / Transparency & Blur
  glassButton: string;
  glassTitle: string;
  glassToggleLabel: string;
  glassEnableHint: string;
  glassOpacityLabel: string;
  glassBlurLabel: string;
  glassReset: string;
  // AI Auto-Tagging & Suggestions
  tagSuggestionsView: string;
  aiTagButton: string;
  aiTagScanning: (count: number) => string;
  aiTagSingleButton: string;
  aiTagRescanButton: string;
  aiTagScanningSingle: string;
  aiTagPendingTitle: string;
  aiTagPendingCount: (count: number) => string;
  aiTagPendingHint: string;
  aiTagApproveAll: string;
  aiTagDismissAll: string;
  aiTagApproveOne: (tag: string) => string;
  aiTagDismissOne: (tag: string) => string;
  aiTagReviewBanner: (items: number, tags: number) => string;
  aiTagEmptySuggestions: string;
  aiTagSectionTitle: string;
  aiTagSectionDesc: (untagged: number, pendingItems: number) => string;
  aiTagScanUntaggedBtn: (count: number) => string;
  aiTagClearPendingBtn: string;
  aiTagAllTagged: string;
  aiTagNoNewToast: string;
  aiTagGeneratedToast: (items: number, tags: number) => string;
  aiTagApprovedToast: (count: number) => string;
  aiTagDismissedToast: (count: number) => string;
  aiTagErrorPrefix: string;
  aiTagManualNote: string;
  // Storage Breakdown Widget
  storageTitle: string;
  storageSubtitle: string;
  storageRefresh: string;
  storageStatusPersistent: string;
  storageStatusBestEffort: string;
  storageQuotaUsedSuffix: string;
  storageQuotaUnavailable: string;
  storageAvailableLabel: string;
  storageFolioDataLabel: string;
  storageCatPhotos: string;
  storageCatVideos: string;
  storageCatThumbs: string;
  storageCatMetadata: string;
  storageRequestPersistBtn: string;
  storageAlreadyPersistent: string;
  storagePersistGranted: string;
  storagePersistDenied: string;
  storagePersistUnsupported: string;
  starterSamplesCount: (count: number) => string;
  // PWA Install Card
  pwaCardTitle: string;
  pwaReadyDesc: string;
  pwaIosDesc: string;
  pwaInstalledDesc: string;
  pwaBrowserHintDesc: string;
  pwaInstallButton: string;
  pwaInstalledLabel: string;
  pwaIosButton: string;
  pwaIosModalTitle: string;
  pwaIosStep1: string;
  pwaIosStep2: string;
  pwaIosStep3: string;
  pwaOfflineNotice: string;
  // Desktop PWA Help Modal
  pwaDesktopHelpButton: string;
  pwaDesktopModalTitle: string;
  pwaDesktopModalSubtitle: string;
  pwaDesktopIframeTip: string;
  pwaDesktopCopyUrl: string;
  pwaDesktopCopied: string;
  pwaDesktopOsWindows: string;
  pwaDesktopOsMac: string;
  pwaDesktopNoteTitle: string;
  pwaDesktopNoteBody: string;
  pwaWinChromeSteps: string[];
  pwaWinEdgeSteps: string[];
  pwaMacChromeSteps: string[];
  pwaMacEdgeSteps: string[];
  pwaMacSafariSteps: string[];
  pwaMacSafariNote: string;
  pwaWinChromeHint: string;
  pwaWinEdgeHint: string;
  pwaMacChromeHint: string;
  pwaMacEdgeHint: string;
  pwaMacSafariHint: string;
  pwaCloseButton: string;
  // Sort & Decision 2 (personal, no stats clutter)
  sortQuality: string;
  decisionButton: string;
  decisionSingleButton: string;
  decisionRescanButton: string;
  decisionEvaluating: (count: number) => string;
  decisionEvaluatingSingle: string;
  decisionSectionTitle: string;
  decisionKeepLabel: string;
  decisionReviewLabel: string;
  decisionArchiveLabel: string;
  decisionApplyPick: string;
  decisionApplyArchive: string;
  decisionQualityLevels: [string, string, string, string];
  decisionCategoryNames: Record<string, string>;
  decisionDoneToast: (count: number) => string;
  decisionErrorPrefix: string;
  decisionAppliedPickToast: string;
  decisionAppliedArchiveToast: string;
  // Animate photo to video (Gemini Omni 1.2 Flash)
  studioTabAnimate: string;
  animateButtonTriage: string;
  animateModalTitle: string;
  animateUploadButton: string;
  animateReplaceButton: string;
  animateNoPhotoHint: string;
  animatePromptLabel: string;
  animatePromptPlaceholder: string;
  animatePresetSubtle: string;
  animatePresetLight: string;
  animatePresetZoom: string;
  animatePresetSubtleText: string;
  animatePresetLightText: string;
  animatePresetZoomText: string;
  animateAspectLabel: string;
  animateAspectLandscape: string;
  animateAspectPortrait: string;
  animateDurationLabel: string;
  animateGenerateButton: string;
  animateGeneratingTitle: string;
  animateGeneratingHint: string;
  animateDownloadButton: string;
  animateSaveToLibraryButton: string;
  animateSavedToLibrary: string;
  animateRetryButton: string;
  animateErrorPrefix: string;
  animateVideoOnlyHint: string;
  // Localized MediaTile aria & tooltips
  tileSimilarTooltip: string;
  tilePickTooltip: string;
  tileFavoriteTooltip: string;
  tileSelectLabel: (title: string) => string;
  tileDeselectLabel: (title: string) => string;
  // 3D Shaped Visual Previewer
  preview3dTitle: string;
  preview3dControlsLabel: string;
  preview3dHideControls: string;
  preview3dShowControls: string;
  preview3dTabShape: string;
  preview3dTabFinish: string;
  preview3dTabMotion: string;
  preview3dTabMedia: string;
  preview3dShapeObsidian: string;
  preview3dShapeMonolith: string;
  preview3dShapeOrbital: string;
  preview3dShapeRibbon: string;
  preview3dShapeCrystal: string;
  preview3dFinishObsidian: string;
  preview3dFinishTitanium: string;
  preview3dFinishGlass: string;
  preview3dFinishBrass: string;
  preview3dLighting: string;
  preview3dLightDarkroom: string;
  preview3dLightGallery: string;
  preview3dLightSilver: string;
  preview3dExplode: string;
  preview3dPlay: string;
  preview3dPause: string;
  preview3dSpeed: string;
  preview3dOrganicPulse: string;
  preview3dCamera: string;
  preview3dCamHero: string;
  preview3dCamCloseup: string;
  preview3dCamTop: string;
  preview3dCamSide: string;
  preview3dResetView: string;
  preview3dCapturePng: string;
  preview3dUploadPhoto: string;
  preview3dFallbackTitle: string;
  preview3dFallbackBody: string;
  preview3dPhysics: string;
  preview3dSpawnBall: string;
  preview3dClearPhysics: string;
  preview3dPhysicsHint: string;
  preview3dGravity: string;
  preview3dGravityMoon: string;
  preview3dGravityEarth: string;
  preview3dGravityJupiter: string;
  preview3dGravityZero: string;
  preview3dGravityUp: string;
  preview3dExplosionImpulse: string;
}

const CS: Translations = {
  appTitle: "Folio — Osobní organizátor fotek a videí",
  navPreview3d: "3D Náhled",
  navLibrary: "Knihovna",
  navTriage: "Třídění",
  navDuplicates: "Duplicity",
  navEditor: "Studio",
  navImport: "Import",
  navTransfer: "Přenos",
  addMedia: "Přidat média",
  toggleSidebar: "Přepnout boční panel alb",
  collections: "Kolekce",
  views: "Pohledy",
  albums: "Alba",
  allMedia: "Všechna média",
  timeline: "Časová osa",
  timelineByDate: "Podle data pořízení",
  expandYear: "Rozbalit rok",
  collapseYear: "Sbalit rok",
  noTimelineDates: "Zatím žádná data pořízení.",
  unassigned: "Nezařazené",
  picks: "Vybrané",
  favorites: "Oblíbené",
  videos: "Videa",
  archive: "Archiv",
  newAlbum: "Nové album",
  albumNamePlaceholder: "Název alba",
  noAlbumsYet: "Zatím žádná alba. Vytvořte první pro rychlé třídění přetažením.",
  removeAlbumConfirm: "Odebrat album?",
  delete: "Smazat",
  cancel: "Zrušit",
  dragHint: "Přetáhněte karty na album, Vybrané, Oblíbené nebo Archiv.",
  searchPlaceholder: "Popište scénu, náladu nebo objekt…",
  matchButton: "Najít",
  clearSearch: "Vymazat hledání",
  densityCompact: "Kompaktní",
  densityStandard: "Standard",
  densityLarge: "Velké",
  aspectFit: "Poměr",
  aspectSquare: "Čtverec",
  sortNewest: "Řazení: Nejnovější",
  sortOldest: "Řazení: Nejstarší",
  sortName: "Řazení: Název",
  sortSize: "Řazení: Velikost",
  sortSimilarity: "Řazení: Podobnost",
  sortCamera: "Řazení: Fotoaparát",
  sortAperture: "Řazení: Clona",
  sortIso: "Řazení: ISO",
  exifFilterButton: "EXIF filtr",
  exifFilterHeading: "Filtr fotoaparátu a expozice",
  exifFilterReset: "Vymazat filtry",
  exifFilterMakeLabel: "Výrobce fotoaparátu",
  exifFilterAllMakes: "Všichni výrobci",
  exifFilterApertureLabel: "Clona objektivu",
  exifFilterAllApertures: "Jakákoli clona",
  exifApertureWide: "Široká (≤ f/2.0)",
  exifApertureFast: "Světelná (f/2.1–f/4.0)",
  exifApertureMid: "Střední (f/4.1–f/8.0)",
  exifApertureNarrow: "Vysoká (> f/8.0)",
  exifApertureExactGroup: "Přesné hodnoty v knihovně",
  exifFilterIsoLabel: "Rozsah ISO",
  exifFilterAllIso: "Jakékoli ISO",
  exifIsoLow: "Nízké (ISO ≤ 200)",
  exifIsoMid: "Střední (ISO 201–800)",
  exifIsoHigh: "Vyšší (ISO 801–3200)",
  exifIsoVeryHigh: "Vysoké (ISO > 3200)",
  exifFilterUnknown: "Bez EXIF údajů",
  exifFilterSortLabel: "Seřadit podle EXIF",
  exifFilterNoDataNote: "V této knihovně zatím nejsou snímky s vloženými EXIF údaji. Nahrajte originální fotografie z fotoaparátu nebo telefonu pro filtrování podle výrobce, clony a ISO.",
  exifFilterScanning: (n) => `Čtení EXIF (${n})`,
  exifFilterActivePrefix: "Aktivní EXIF filtr",
  selectAll: "Vybrat vše",
  deselectAll: "Zrušit výběr",
  indexing: (n) => `Indexování ${n}`,
  itemCount: (n) => (n === 1 ? "1 položka" : n >= 2 && n <= 4 ? `${n} položky` : `${n} položek`),
  similarToPrefix: "Vizuálně podobné snímky k",
  rankedForPrefix: "Seřazeno podle shody pro",
  clearMatch: "Zrušit shodu",
  retry: "Zkusit znovu",
  selectedCount: (n) => `${n} vybráno`,
  pickAction: "Vybrat",
  favoriteAction: "Oblíbené",
  archiveAction: "Archivovat",
  addToAlbumPlaceholder: "Přidat do alba…",
  wrapInVault: "Zabalit do trezoru",
  confirmDeleteQuestion: "Trvale odstranit?",
  confirm: "Potvrdit",
  clear: "Zrušit",
  emptyDarkroomTitle: "Vaše temná komora je prázdná",
  emptyNoMatchTitle: "V tomto pohledu nejsou žádné shody",
  emptyCollectionTitle: "Tato kolekce je zatím prázdná",
  emptyDarkroomBody: "Přetáhněte fotky nebo videa kamkoli do okna nebo použijte tlačítko Přidat média.",
  emptyCollectionBody: "Zkuste vymazat aktivní filtr nebo přetáhněte položky z pohledu Všechna média.",
  tilePick: "Vybráno",
  tileArchived: "Archiv",
  tileSimilar: "Podobné",
  tileInspect: "Detail",
  matchSuffix: "shoda",
  // Triage
  triageExit: "Zpět",
  triageEmptyTitle: "Žádné položky k třídění",
  triageEmptyBody: "Vyberte jiné album nebo naimportujte fotky a videa pro rychlé třídění klávesnicí.",
  backToLibrary: "Zpět do knihovny",
  findSimilar: "Najít podobné",
  exifButton: "EXIF",
  hideInspector: "Skrýt inspektor",
  showInspector: "Zobrazit inspektor",
  previousItem: "Předchozí položka",
  nextItem: "Další položka",
  loadingPreview: "Načítání náhledu…",
  decisionHeading: "Rozhodnutí",
  inboxStatus: "Vstup",
  favorited: "V oblíbených",
  markFavorite: "Označit jako oblíbené",
  dimensions: "Rozlišení",
  fileSize: "Velikost",
  duration: "Délka",
  captured: "Pořízeno",
  filename: "Soubor",
  titleLabel: "Název",
  tagsLabel: "Štítky",
  tagsPlaceholder: "pobřeží, západ, cesta",
  notesLabel: "Poznámky",
  notesPlaceholder: "Přidejte poznámku k tomuto snímku…",
  albumsHeading: "Alba",
  createAlbumsHint: "Vytvořte alba v bočním panelu pro rychlé přiřazení.",
  deletePermanentQuestion: "Smazat trvale?",
  deleteItem: "Odstranit položku",
  triageLegend: "J / K nebo ← / → Krok · P Vybrat · X Archiv · F Oblíbené · I EXIF · 1–9 Album · S Podobné · Z Zpět",
  triageEscLegend: "Esc Knihovna",
  // EXIF
  copyButton: "Kopírovat",
  copiedButton: "Zkopírováno",
  readingExif: "Čtení EXIF metadat…",
  noExifVideo: "Video soubory neobsahují klasickou hlavičku EXIF fotoaparátu. Níže jsou zobrazeny vlastnosti souboru.",
  noExifImage: "Tento obrázek neobsahuje vložená EXIF nastavení fotoaparátu. Níže jsou zobrazeny dostupné údaje o souboru.",
  shutterSpeed: "Závěrka",
  aperture: "Clona",
  iso: "ISO",
  focalLength: "Ohnisko",
  cameraAndCapture: "Fotoaparát a expozice",
  imageAndFile: "Obraz a soubor",
  captureDate: "Datum pořízení",
  camera: "Fotoaparát",
  lens: "Objektiv",
  exposureProgram: "Program expozice",
  exposureBias: "Korekce expozice",
  meteringMode: "Měření",
  whiteBalance: "Vyvážení bílé",
  flash: "Blesk",
  gpsCoords: "GPS souřadnice",
  format: "Formát",
  aspectRatio: "Poměr stran",
  colorSpace: "Barevný prostor",
  orientation: "Orientace",
  software: "Software",
  imported: "Importováno",
  exifEscHint: "Stiskněte Esc nebo I pro zavření",
  done: "Hotovo",
  // Duplicates
  duplicatesTitle: "Duplicitní a podobné skupiny",
  duplicatesSubtitle: (indexed, active) =>
    `Seskupeno podle vizuální podobnosti u ${indexed} z ${active} aktivních položek`,
  matchThreshold: "Práh shody",
  indexPendingCount: (n) => `Indexovat ${n} čekajících`,
  clusterTitle: (idx) => `Skupina ${idx}`,
  clusterMeta: (count, pct) => `${count} snímků · max. shoda ${pct}`,
  keepBestArchiveOthers: "Ponechat nejlepší a ostatní archivovat",
  suggestedBest: "Doporučeno",
  picked: "Vybráno",
  keep: "Ponechat",
  noClustersNeedIndexTitle: "Pro porovnání je třeba zaindexovat média",
  noClustersTitle: "Žádné podobné skupiny na této hranici",
  noClustersNeedIndexBody: "Vyhledávání duplicit porovnává vizuální vektory vašich fotek a náhledů videí.",
  noClustersBody: (pct) => `Žádná dvojice nedosáhla shody ${pct} nebo vyšší. Snižte práh shody posuvníkem.`,
  indexPendingButton: "Indexovat čekající položky",
  // Import & Export
  importTitle: "Import, indexace a záloha",
  importSubtitle: "Vaše fotky, videa, alba a vyhledávací vektory zůstávají lokálně v tomto prohlížeči. Kdykoli můžete vyexportovat zálohu manifestu.",
  totalMedia: "Celkem médií",
  photosAndVideos: (p, v) => `${p} fotek · ${v} videí`,
  indexedForSearch: "Indexováno pro hledání",
  estimatedSize: "Odhadovaná velikost",
  addPhotosVideos: "Přidat fotky a videa",
  dropzoneTitle: "Přetáhněte fotky nebo videa sem, nebo klikněte pro výběr",
  dropzoneSub: "Podporuje JPG, PNG, WebP, GIF, MP4, WebM a MOV. Náhledy videí se vytvoří automaticky.",
  visualSearchIndex: "Index vizuálního hledání",
  indexPendingDesc: (n) => `${n} položek ještě čeká na výpočet vektoru pro přirozené hledání, podobné snímky a duplicity.`,
  indexReadyDesc: "Všechny položky v knihovně jsou zaindexované a připravené k rychlému sémantickému vyhledávání.",
  upToDate: "Aktuální",
  exportWorkspaceTitle: "Exportovat knihovnu",
  exportWorkspaceDesc: "Uloží všechna alba, stavy, oblíbené položky, poznámky, štítky a vyhledávací vektory do jednoho souboru JSON.",
  includeThumbs: "Zahrnout kompaktní náhledy",
  exportJsonBackup: "Exportovat JSON zálohu",
  importBackupTitle: "Importovat zálohu",
  importBackupDesc: "Obnoví alba, štítky, poznámky a vektory z dříve vyexportovaného souboru Folio.",
  modeMerge: "Sloučit",
  modeReplace: "Nahradit",
  chooseJsonBackup: "Vybrat JSON zálohu",
  starterSamplesTitle: "Ukázkové fotografie",
  starterSamplesDesc: (n) => `Pro okamžité vyzkoušení je vloženo ${n} ukázkových snímků. Kdykoli je můžete odstranit.`,
  confirmClear: "Potvrdit smazání",
  clearSamplePhotos: "Odstranit ukázkové fotky",
  languageLabel: "Jazyk rozhraní",
  languageHint: "Výchozí je čeština s možností okamžitého přepnutí do angličtiny.",
  // Transfer / Vault
  transferTitle: "Šifrovaný přenos a trezor (.fvault)",
  transferSubtitle: "Zabalte vybrané fotky a videa přímo v prohlížeči do jednoho souboru šifrovaného pomocí AES-256-GCM. Heslo ani nešifrovaná data nikdy neopustí vaše zařízení.",
  tabWrap: "Zabalit a odeslat",
  tabUnlock: "Odemknout a rozbalit",
  stepSelectFiles: "1. Vyberte soubory k ochraně",
  filterAllAlbums: "Všechna alba",
  selectionSummary: (count, size) => `Vybráno: ${count} · ${size}`,
  noMediaToWrap: "V tomto filtru nejsou žádné položky. Přepněte filtr nebo přidejte média.",
  stepProtection: "2. Nastavení zabezpečení",
  vaultNameLabel: "Název balíčku",
  passwordLabel: "Heslo trezoru",
  passwordConfirmLabel: "Potvrzení hesla",
  passwordPlaceholder: "Zadejte silné heslo…",
  passwordMismatch: "Hesla se neshodují.",
  passwordWeak: "Slabé heslo",
  passwordFair: "Střední heslo",
  passwordStrong: "Silné heslo",
  includeHintToggle: "Přidat nešifrovanou nápovědu k heslu",
  hintPlaceholder: "Krátká připomínka bez uvedení hesla",
  optStripExif: "Odstranit EXIF a GPS metadata",
  optStripExifDesc: "Před zašifrováním překóduje obrázky tak, aby neobsahovaly údaje o fotoaparátu ani poloze.",
  optChecksums: "Ověření integrity SHA-256",
  optChecksumsDesc: "Uloží kontrolní součty každého souboru pro ověření při rozbalení.",
  optExpiry: "Datum vypršení platnosti",
  optExpiryDesc: "Volitelně nastaví datum, po kterém Folio odmítne trezor odemknout.",
  optKeyfile: "Dvoufázový klíčový soubor (.fkey)",
  optKeyfileDesc: "Kombinuje náhodný klíčový soubor s heslem. Bez obou nelze balíček otevřít.",
  generateKeyfile: "Vygenerovat nový .fkey",
  downloadKeyfile: "Stáhnout .fkey",
  uploadKeyfile: "Načíst .fkey",
  keyfileReady: (name) => `Klíčový soubor připraven: ${name}`,
  keyfileRequiredError: "Vygenerujte nebo načtěte klíčový soubor (.fkey).",
  buildVaultButton: "Vytvořit šifrovaný balíček (.fvault)",
  buildingVault: "Šifrování a balení…",
  vaultReadyTitle: "Trezor je připraven k odeslání",
  vaultFingerprint: "Otisk SHA-256",
  vaultProtectedWith: "Aktivní ochrana",
  routesTitle: "3. Trasa doručení",
  routeDownloadTitle: "Stáhnout balíček .fvault",
  routeDownloadDesc: "Univerzální šifrovaný soubor pro USB, Syncthing, LocalSend, mesh uzly nebo jakýkoli cloud.",
  routeDownloadBtn: "Stáhnout .fvault",
  routeShareTitle: "Sdílet přes zařízení",
  routeShareDesc: "Předá šifrovaný soubor přímo systémovému menu (Nearby, AirDrop, cloudové nebo mesh aplikace).",
  routeShareBtn: "Sdílet soubor",
  routeShareUnsupported: "Tento prohlížeč nepodporuje přímé sdílení souborů. Použijte stažení .fvault.",
  routeEndpointTitle: "Odeslat přímo na HTTPS endpoint",
  routeEndpointDesc: "Odešle již zašifrované bajty z prohlížeče (PUT/POST) na váš WebDAV, cloud nebo mesh bránu.",
  endpointUrlPlaceholder: "https://cloud.example.com/upload/balicek.fvault",
  endpointTokenPlaceholder: "Volitelný Bearer token (neukládá se)",
  endpointMethodLabel: "Metoda",
  endpointHttpWarning: "Upozornění: HTTP není šifrované pro přenos. Doporučujeme HTTPS (samotný .fvault zůstává zašifrovaný).",
  endpointPushBtn: "Odeslat šifrovaný balíček",
  endpointPushing: "Odesílání…",
  endpointPushSuccess: (status) => `Odesláno úspěšně (HTTP ${status}).`,
  routeCurlTitle: "Příkaz pro terminál / mesh relay",
  routeCurlDesc: "Zkopírujte příkaz curl pro nahrání staženého souboru .fvault na server nebo přes lokální síť.",
  copyCommandBtn: "Kopírovat příkaz",
  unlockDropTitle: "Přetáhněte soubor .fvault nebo klikněte pro výběr",
  unlockDropSub: "Dešifrování a kontrola integrity probíhá výhradně lokálně v prohlížeči.",
  unlockHeaderTitle: "Hlavička šifrovaného balíčku",
  unlockRequiresKeyfile: "Vyžaduje klíčový soubor (.fkey)",
  unlockHasExpiry: "Obsahuje časové omezení",
  unlockHintLabel: "Nápověda",
  unlockPasswordLabel: "Heslo trezoru",
  unlockKeyfileLabel: "Klíčový soubor (.fkey)",
  unlockBtn: "Odemknout a ověřit",
  unlockingBtn: "Dešifrování…",
  unlockExpiredError: (date) => `Platnost tohoto trezoru vypršela dne ${date}.`,
  unlockFilesTitle: (n) => `Rozbalené soubory (${n})`,
  integrityVerified: "SHA-256 ověřeno",
  integrityFailed: "Neplatný kontrolní součet",
  integritySkipped: "Bez kontrolního součtu",
  downloadFile: "Stáhnout",
  importToLibrary: "Importovat vše do knihovny",
  importedToLibrary: (n) => `Importováno ${n} souborů z trezoru do knihovny.`,
  invalidVaultFile: "Neplatný soubor .fvault.",
  globalDropTitle: "Přetáhněte fotky a videa pro import",
  globalDropSub: "Uloženo lokálně uvnitř vašeho prohlížeče",
  loadingWorkspace: "Načítání prostoru Folio…",
  undo: "Zpět",
  dismiss: "Zavřít",
  dateLocale: "cs-CZ",
  // Studio Editor & Converter
  editInStudio: "Upravit",
  studioEmptyTitle: "Vyberte fotku nebo video k úpravě a převodu",
  studioEmptyBody: "Zvolte položku z pásu níže nebo otevřete lokální soubor přímo z disku. Všechny úpravy a převody probíhají lokálně v prohlížeči.",
  studioOpenLocal: "Otevřít soubor z disku",
  studioSwitchMedia: "Média z knihovny",
  studioTabEnhance: "Vylepšení",
  studioTabDesign: "Design",
  studioTabConvert: "Převod",
  studioPresets: "Rychlé presety",
  studioPresetOriginal: "Originál",
  studioPresetAuto: "Auto",
  studioPresetVivid: "Živé",
  studioPresetMoody: "Tmavý",
  studioPresetGolden: "Zlatá hodina",
  studioPresetFilm: "Jemný film",
  studioPresetBw: "Černobílý",
  studioPresetCrisp: "Ostrý detail",
  studioPresetClarendon: "Clarendon",
  studioPresetGingham: "Gingham",
  studioPresetMoon: "Moon B&W",
  studioPresetLark: "Lark",
  studioPresetJuno: "Juno",
  studioPresetAden: "Aden",
  studioPresetValencia: "Valencia",
  studioPresetTealOrange: "Kinematografický Teal & Orange",
  studioPresetTechnicolor: "Technicolor 50. léta",
  studioPresetPolaroid: "Polaroid Retro",
  studioPresetCyberpunk: "Cyberpunk Neon",
  studioPresetNoir: "Noir Velvet",
  studioPresetKodachrome: "Kodachrome Diapozitiv",
  studioPresetSuper8: "Super 8mm Vintage",
  studioClarity: "Struktura / Clarity",
  studioDepthTexture: "Hloubka textury / Tilt-Shift",
  studioResetAll: "Obnovit vše",
  studioBeforeAfter: "Před / Po",
  studioOriginalLabel: "Originál",
  studioEnhancedLabel: "Upraveno",
  studioBrightness: "Jas",
  studioContrast: "Kontrast",
  studioSaturation: "Sytost",
  studioWarmth: "Teplota barev",
  studioExposure: "Expozice",
  studioFade: "Matný nádech",
  studioSharpen: "Doostření",
  studioBlur: "Rozmazání",
  studioVignette: "Vinětace",
  studioGrain: "Filmové zrno",
  studioGrayscale: "Odstíny šedi",
  studioSepia: "Sépie",
  studioTransform: "Otočení a ořez",
  studioRotateLeft: "Otočit vlevo",
  studioRotateRight: "Otočit vpravo",
  studioFlipH: "Překlopit vodorovně",
  studioFlipV: "Překlopit svisle",
  studioCropAspect: "Poměr ořezu",
  studioAspectOriginal: "Původní",
  studioFrameBorder: "Rámeček",
  studioBorderWidth: "Tloušťka okraje",
  studioBorderColor: "Barva okraje",
  studioWatermark: "Vodoznak / popisek",
  studioWatermarkPlaceholder: "Např. © Vaše jméno nebo datum",
  studioWatermarkPos: "Pozice textu",
  studioPosBR: "Vpravo dole",
  studioPosBL: "Vlevo dole",
  studioPosTR: "Vpravo nahoře",
  studioPosTL: "Vlevo nahoře",
  studioPosCenter: "Uprostřed",
  studioWatermarkSize: "Velikost textu",
  studioWatermarkOpacity: "Průhlednost",
  studioWatermarkColor: "Barva textu",
  studioConvertImageTitle: "Převod obrázku a rozlišení",
  studioConvertVideoTitle: "Převod videa a rozlišení",
  studioOutputFormat: "Výstupní formát",
  studioQuality: "Kvalita",
  studioResolution: "Rozlišení",
  studioResOriginal: "Původní",
  studioResCustom: "Vlastní",
  studioWidth: "Šířka (px)",
  studioHeight: "Výška (px)",
  studioLockAspect: "Zachovat poměr stran",
  studioEstimatedSize: "Výsledná velikost",
  studioVideoFps: "Snímková frekvence",
  studioVideoBitrate: "Datový tok",
  studioVideoTrim: "Ořez délky videa",
  studioTrimStart: "Začátek",
  studioTrimEnd: "Konec",
  studioKeepAudio: "Zachovat zvukovou stopu",
  studioDownloadBtn: "Stáhnout výsledek",
  studioSaveCopyBtn: "Uložit kopii do knihovny",
  studioConverting: "Převádění…",
  studioCancelConvert: "Zrušit",
  studioExportSuccess: (name) => `Soubor ${name} byl připraven ke stažení.`,
  studioSavedToLibrary: (name) => `Nová kopie „${name}“ byla uložena do knihovny.`,
  studioVideoUnsupported: "Tento prohlížeč nepodporuje převod videa přes MediaRecorder.",
  studioVideoNote: "Převod videa běží v reálném čase přímo v prohlížeči a aplikuje aktuální filtry, ořez i rámeček.",
  studioSourceMeta: "Zdroj",
  studioOutputMeta: "Výstup",
  studioRenderFailed: "Nepodařilo se vykreslit nebo převést soubor.",
  studioImageOnlyWarning: "Doostření a filmové zrno se u videa při převodu nepočítají kvůli rychlosti.",
  // Glass / Transparency & Blur
  glassButton: "Sklo",
  glassTitle: "Průhlednost a rozmazání",
  glassToggleLabel: "Průhledný režim",
  glassEnableHint: "Zapne poloprůhledné panely s nastavitelným rozmazáním pozadí (fotky a videa zůstávají zcela ostré).",
  glassOpacityLabel: "Neprůhlednost panelů",
  glassBlurLabel: "Úroveň rozmazání",
  glassReset: "Výchozí",
  // AI Auto-Tagging & Suggestions
  tagSuggestionsView: "Návrhy štítků",
  aiTagButton: "AI štítky",
  aiTagScanning: (n) => `Tagování ${n}`,
  aiTagSingleButton: "Navrhnout štítky",
  aiTagRescanButton: "Znovu naskenovat",
  aiTagScanningSingle: "Analyzuji snímek…",
  aiTagPendingTitle: "Návrhy štítků ke schválení",
  aiTagPendingCount: (n) => (n === 1 ? "1 návrh" : n >= 2 && n <= 4 ? `${n} návrhy` : `${n} návrhů`),
  aiTagPendingHint: "Klikněte na štítek pro schválení do knihovny nebo × pro zahození.",
  aiTagApproveAll: "Schválit vše",
  aiTagDismissAll: "Zahodit vše",
  aiTagApproveOne: (tag) => `Schválit štítek „${tag}“`,
  aiTagDismissOne: (tag) => `Zahodit štítek „${tag}“`,
  aiTagReviewBanner: (items, tags) =>
    `${items === 1 ? "1 snímek" : items >= 2 && items <= 4 ? `${items} snímky` : `${items} snímků`} čeká na schválení (${tags} ${tags === 1 ? "návrh" : tags >= 2 && tags <= 4 ? "návrhy" : "návrhů"})`,
  aiTagEmptySuggestions: "Žádné návrhy štítků nečekají na schválení. Vyberte snímky v knihovně nebo spusťte analýzu v Třídění.",
  aiTagSectionTitle: "AI návrhy štítků (ruční)",
  aiTagSectionDesc: (untagged, pendingItems) =>
    `${untagged} fotografií zatím nemá žádné schválené štítky · ${pendingItems} položek čeká na revizi návrhů. Skenování se spouští pouze ručně a vždy generuje podrobné české štítky (až 10 na snímek).`,
  aiTagScanUntaggedBtn: (n) => `Analyzovat bez štítků (${n})`,
  aiTagClearPendingBtn: "Zahodit všechny návrhy",
  aiTagAllTagged: "Všechny položky mají štítky",
  aiTagNoNewToast: "AI nenavrhla žádné nové štítky (mohou již být schváleny).",
  aiTagGeneratedToast: (items, tags) =>
    `Připraveno ${tags} návrhů štítků u ${items === 1 ? "1 snímku" : items >= 2 && items <= 4 ? `${items} snímků` : `${items} snímků`} ke schválení.`,
  aiTagApprovedToast: (n) =>
    `Schváleno ${n} ${n === 1 ? "štítek" : n >= 2 && n <= 4 ? "štítky" : "štítků"}.`,
  aiTagDismissedToast: (n) =>
    `Zahozeno ${n} ${n === 1 ? "návrh" : n >= 2 && n <= 4 ? "návrhy" : "návrhů"}.`,
  aiTagErrorPrefix: "AI tagování selhalo",
  aiTagManualNote: "Vždy v češtině · čeká na vaše schválení",
  // Storage Breakdown Widget
  storageTitle: "Využití místního úložiště (IndexedDB)",
  storageSubtitle: "Přehled skutečné velikosti médií, náhledů a metadat uložených přímo v tomto prohlížeči.",
  storageRefresh: "Obnovit",
  storageStatusPersistent: "Trvalé",
  storageStatusBestEffort: "Dočasné",
  storageQuotaUsedSuffix: "kvóty prohlížeče",
  storageQuotaUnavailable: "Kvóta prohlížeče není k dispozici",
  storageAvailableLabel: "Volné místo",
  storageFolioDataLabel: "Data Folio",
  storageCatPhotos: "Fotografie",
  storageCatVideos: "Videa",
  storageCatThumbs: "Náhledy",
  storageCatMetadata: "Metadata a vektory",
  storageRequestPersistBtn: "Požádat o trvalé úložiště",
  storageAlreadyPersistent: "Úložiště je chráněno proti automatickému smazání.",
  storagePersistGranted: "Prohlížeč povolil trvalé úložiště pro Folio.",
  storagePersistDenied: "Prohlížeč ponechal režim Dočasné (best-effort). Doporučujeme pravidelné JSON nebo .fvault zálohy.",
  storagePersistUnsupported: "Tento prohlížeč nepodporuje požadavek na trvalé úložiště.",
  starterSamplesCount: (n) => `Smazat ${n} ukázkových fotek?`,
  // PWA Install Card
  pwaCardTitle: "Instalovat Folio jako aplikaci",
  pwaReadyDesc: "Spouštějte Folio v samostatném okně na ploše nebo mobilu s offline přístupem k lokální knihovně.",
  pwaIosDesc: "Přidejte Folio na plochu iPhonu nebo iPadu pro spuštění na celou obrazovku.",
  pwaInstalledDesc: "Folio běží jako nainstalovaná aplikace s aktivní offline mezipamětí.",
  pwaBrowserHintDesc: "Pro instalaci na plochu otevřete Folio v prohlížeči Chrome, Edge nebo Safari a zvolte Instalovat aplikaci.",
  pwaInstallButton: "Instalovat aplikaci",
  pwaInstalledLabel: "Nainstalováno",
  pwaIosButton: "Návod pro iOS",
  pwaIosModalTitle: "Instalace na iPhone / iPad",
  pwaIosStep1: "Klepněte na tlačítko Sdílet v liště Safari",
  pwaIosStep2: "Sjeďte níže a vyberte Přidat na plochu.",
  pwaIosStep3: "Potvrďte klepnutím na Přidat v pravém horním rohu.",
  pwaOfflineNotice: "Offline režim — prohlížení, alba, třídění, Studio i .fvault fungují lokálně. AI hledání a tagování vyžadují připojení.",
  // Desktop PWA Help Modal
  pwaDesktopHelpButton: "Návod pro Windows / macOS",
  pwaDesktopModalTitle: "Jak nainstalovat Folio na počítač",
  pwaDesktopModalSubtitle: "Návod krok za krokem pro spuštění Folia jako samostatné aplikace s offline přístupem.",
  pwaDesktopIframeTip: "Prohlížíš aplikaci v náhledu uvnitř rámečku. Pro zobrazení instalační ikony prohlížeče ji nejdřív otevři na vlastní záložce.",
  pwaDesktopCopyUrl: "Kopírovat odkaz",
  pwaDesktopCopied: "Odkaz zkopírován",
  pwaDesktopOsWindows: "Windows",
  pwaDesktopOsMac: "macOS",
  pwaDesktopNoteTitle: "Kde jsou uložená tvoje data",
  pwaDesktopNoteBody: "Fotky, videa i alba zůstávají uložená lokálně v IndexedDB toho prohlížeče, ze kterého Folio nainstaluješ. Pro přenos mezi zařízeními použij zálohu JSON nebo šifrovaný balíček .fvault.",
  pwaWinChromeSteps: [
    "Otevři Folio v prohlížeči Google Chrome v samostatném okně (ne v anonymním režimu).",
    "Vpravo v adresním řádku klikni na ikonu monitoru se šipkou „Instalovat Folio“.",
    "Pokud ikonu nevidíš, otevři menu ⋮ (vpravo nahoře) → Uložit a sdílet → Instalovat stránku jako aplikaci…",
    "Potvrď kliknutím na Instalovat. Folio se otevře ve vlastním okně a přidá se do nabídky Start (můžeš ho připnout na hlavní panel).",
  ],
  pwaWinEdgeSteps: [
    "Otevři Folio v prohlížeči Microsoft Edge v běžném okně.",
    "Vpravo v adresním řádku klikni na ikonu tří čtverečků s pluskem „Aplikace je k dispozici. Instalovat Folio“.",
    "Alternativně otevři menu ⋯ (vpravo nahoře) → Aplikace → Instalovat tento web jako aplikaci.",
    "Potvrď kliknutím na Instalovat a v následném okně vyber, zda chceš zástupce připnout na hlavní panel nebo na plochu.",
  ],
  pwaMacChromeSteps: [
    "Otevři Folio v prohlížeči Google Chrome v běžném okně.",
    "Vpravo v adresním řádku klikni na ikonu „Instalovat Folio“.",
    "Nebo zvol menu ⋮ (vpravo nahoře) → Uložit a sdílet → Instalovat stránku jako aplikaci…",
    "Potvrď kliknutím na Instalovat. Aplikace se uloží do složky Aplikace (Aplikace Chrome) a můžeš si ji připnout do Docku.",
  ],
  pwaMacEdgeSteps: [
    "Otevři Folio v prohlížeči Microsoft Edge v běžném okně.",
    "Vpravo v adresním řádku klikni na ikonu „Instalovat Folio“.",
    "Nebo klikni na menu ⋯ (vpravo nahoře) → Aplikace → Instalovat tento web jako aplikaci.",
    "Potvrď instalaci. Folio se spustí jako samostatná aplikace a ikonku si můžeš podržet v Docku.",
  ],
  pwaMacSafariSteps: [
    "Otevři Folio v Safari na macOS Sonoma (14) nebo novějším.",
    "V horní liště menu zvol Soubor → Přidat do Docku… (případně klikni na tlačítko Sdílet → Přidat do Docku).",
    "Zkontroluj název „Folio“ a klikni na Přidat.",
    "Folio se objeví v Docku a bude se otevírat ve vlastním okně bez lišt prohlížeče.",
  ],
  pwaMacSafariNote: "Tip: Webové aplikace v Docku vyžadují macOS Sonoma (14) nebo novější. Na starším macOS použij Chrome nebo Edge.",
  pwaWinChromeHint: "Chrome 114+ · nabídka Start i hlavní panel",
  pwaWinEdgeHint: "Edge · nabídka Start, plocha i hlavní panel",
  pwaMacChromeHint: "Chrome · Launchpad i Dock",
  pwaMacEdgeHint: "Edge · samostatné okno i Dock",
  pwaMacSafariHint: "Safari 17+ · macOS Sonoma a novější",
  pwaCloseButton: "Zavřít návod",
  // Sort & Decision 2 (personal, no stats clutter)
  sortQuality: "Kvalita (AI)",
  decisionButton: "Ohodnotit AI",
  decisionSingleButton: "Ohodnotit snímek",
  decisionRescanButton: "Ohodnotit znovu",
  decisionEvaluating: (count) => `Hodnotím (${count})…`,
  decisionEvaluatingSingle: "Hodnotím…",
  decisionSectionTitle: "Osobní AI posouzení",
  decisionKeepLabel: "Doporučeno ponechat",
  decisionReviewLabel: "Stojí za kontrolu",
  decisionArchiveLabel: "Spíše do archivu",
  decisionApplyPick: "Označit jako výběr",
  decisionApplyArchive: "Přesunout do archivu",
  decisionQualityLevels: ["K vyřazení", "Slabší", "Dobrá", "Výborná"],
  decisionCategoryNames: {
    architecture: "Architektura",
    food: "Jídlo",
    interior: "Interiér",
    landscape: "Krajina",
    nature: "Příroda",
    other: "Ostatní",
    portrait: "Portrét",
    product: "Produkt",
    street: "Ulice",
  },
  decisionDoneToast: (count) =>
    count === 1 ? "Snímek byl ohodnocen." : `Ohodnoceno snímků: ${count}.`,
  decisionErrorPrefix: "AI hodnocení",
  decisionAppliedPickToast: "Snímek označen jako výběr.",
  decisionAppliedArchiveToast: "Snímek přesunut do archivu.",
  // Animate photo to video (Gemini Omni 1.2 Flash)
  studioTabAnimate: "Animovat",
  animateButtonTriage: "Oživit na video",
  animateModalTitle: "Oživit fotku na video",
  animateUploadButton: "Nahrát fotku",
  animateReplaceButton: "Jiná fotka",
  animateNoPhotoHint: "Vyber fotku z knihovny nebo nahraj obrázek z počítače.",
  animatePromptLabel: "Jak se má scéna pohnout",
  animatePromptPlaceholder: "Např. jemný pohyb kamery do strany, vítr v listí a měkké večerní světlo…",
  animatePresetSubtle: "Jemný pohyb",
  animatePresetLight: "Světlo a vítr",
  animatePresetZoom: "Přiblížení",
  animatePresetSubtleText:
    "Subtle slow handheld drift keeping the subject sharp and natural with realistic motion.",
  animatePresetLightText:
    "Gentle breeze moving natural details while soft warm light shifts slowly across the scene.",
  animatePresetZoomText:
    "Smooth cinematic slow push-in toward the main subject with natural depth and calm atmosphere.",
  animateAspectLabel: "Poměr stran",
  animateAspectLandscape: "16:9 na šířku",
  animateAspectPortrait: "9:16 na výšku",
  animateDurationLabel: "Délka",
  animateGenerateButton: "Vytvořit video",
  animateGeneratingTitle: "Vytvářím video…",
  animateGeneratingHint: "Generování obvykle trvá 30–120 sekund. Nech prosím okno otevřené.",
  animateDownloadButton: "Stáhnout MP4",
  animateSaveToLibraryButton: "Uložit do knihovny",
  animateSavedToLibrary: "Video bylo uloženo do knihovny.",
  animateRetryButton: "Vytvořit jiné",
  animateErrorPrefix: "Generování videa selhalo",
  animateVideoOnlyHint: "Animovat lze jen fotku. Vyber obrázek nebo nahraj novou fotku.",
  // Localized MediaTile aria & tooltips
  tileSimilarTooltip: "Hledat podobné snímky (S)",
  tilePickTooltip: "Označit jako výběr (P)",
  tileFavoriteTooltip: "Přidat do oblíbených (F)",
  tileSelectLabel: (title) => `Vybrat ${title}`,
  tileDeselectLabel: (title) => `Zrušit výběr ${title}`,
  // 3D Shaped Visual Previewer
  preview3dTitle: "3D Vizuální náhled",
  preview3dControlsLabel: "Ovládání 3D náhledu",
  preview3dHideControls: "Skrýt ovládání (H)",
  preview3dShowControls: "Zobrazit ovládání (H)",
  preview3dTabShape: "Tvar",
  preview3dTabFinish: "Materiál a světlo",
  preview3dTabMotion: "Pohyb a kamera",
  preview3dTabMedia: "Média",
  preview3dShapeObsidian: "Obsidiánová smyčka",
  preview3dShapeMonolith: "Kinetický rám",
  preview3dShapeOrbital: "Orbitální čočka",
  preview3dShapeRibbon: "Filmová stuha",
  preview3dShapeCrystal: "Krystalová klec",
  preview3dFinishObsidian: "Obsidián",
  preview3dFinishTitanium: "Broušený titan",
  preview3dFinishGlass: "Studiové sklo",
  preview3dFinishBrass: "Teplá mosaz",
  preview3dLighting: "Světlo",
  preview3dLightDarkroom: "Temná komora",
  preview3dLightGallery: "Galerie",
  preview3dLightSilver: "Stříbrné",
  preview3dExplode: "Rozklad",
  preview3dPlay: "Animovat",
  preview3dPause: "Pozastavit",
  preview3dSpeed: "Rychlost",
  preview3dOrganicPulse: "Organický dech",
  preview3dCamera: "Kamera",
  preview3dCamHero: "Hlavní",
  preview3dCamCloseup: "Detail",
  preview3dCamTop: "Shora",
  preview3dCamSide: "Z boku",
  preview3dResetView: "Obnovit pohled (R)",
  preview3dCapturePng: "Uložit 3D snímek (PNG)",
  preview3dUploadPhoto: "Nahrát fotku",
  preview3dFallbackTitle: "3D WebGL náhled není k dispozici",
  preview3dFallbackBody: "Prohlížeč dočasně pozastavil WebGL kontext. Zobrazen je statický náhled.",
  preview3dPhysics: "Fyzika a odrazy",
  preview3dSpawnBall: "Vystřelit kouli",
  preview3dClearPhysics: "Smazat koule",
  preview3dPhysicsHint: "Kliknutím do scény vystřelíte odrážející se fyzikální kouli",
  preview3dGravity: "Gravitace",
  preview3dGravityMoon: "Měsíc (-1.6)",
  preview3dGravityEarth: "Země (-9.8)",
  preview3dGravityJupiter: "Jupiter (-24.8)",
  preview3dGravityZero: "Beztíže (0G)",
  preview3dGravityUp: "Nahoru (+9.8)",
  preview3dExplosionImpulse: "Výbušný impuls",
};

const EN: Translations = {
  appTitle: "Folio — Personal Photo & Video Organizer",
  navPreview3d: "3D Stage",
  navLibrary: "Library",
  navTriage: "Triage",
  navDuplicates: "Duplicates",
  navEditor: "Studio",
  navImport: "Import",
  navTransfer: "Transfer",
  addMedia: "Add Media",
  toggleSidebar: "Toggle albums sidebar",
  collections: "Collections",
  views: "Views",
  albums: "Albums",
  allMedia: "All Media",
  timeline: "Timeline",
  timelineByDate: "By capture date",
  expandYear: "Expand year",
  collapseYear: "Collapse year",
  noTimelineDates: "No capture dates yet.",
  unassigned: "Unassigned",
  picks: "Picks",
  favorites: "Favorites",
  videos: "Videos",
  archive: "Archive",
  newAlbum: "New album",
  albumNamePlaceholder: "Album name",
  noAlbumsYet: "No albums yet. Create one to drag and sort items.",
  removeAlbumConfirm: "Remove album?",
  delete: "Delete",
  cancel: "Cancel",
  dragHint: "Drag cards onto any album, Picks, Favorites, or Archive.",
  searchPlaceholder: "Describe a scene, mood, or object to search…",
  matchButton: "Match",
  clearSearch: "Clear search",
  densityCompact: "Compact",
  densityStandard: "Standard",
  densityLarge: "Large",
  aspectFit: "Fit",
  aspectSquare: "Square",
  sortNewest: "Sort: Newest",
  sortOldest: "Sort: Oldest",
  sortName: "Sort: Title",
  sortSize: "Sort: File Size",
  sortSimilarity: "Sort: Similarity",
  sortCamera: "Sort: Camera Make",
  sortAperture: "Sort: Aperture",
  sortIso: "Sort: ISO",
  exifFilterButton: "EXIF Filter",
  exifFilterHeading: "Camera & exposure filter",
  exifFilterReset: "Clear filters",
  exifFilterMakeLabel: "Camera manufacturer",
  exifFilterAllMakes: "All manufacturers",
  exifFilterApertureLabel: "Lens aperture",
  exifFilterAllApertures: "All apertures",
  exifApertureWide: "Wide (≤ f/2.0)",
  exifApertureFast: "Fast (f/2.1–f/4.0)",
  exifApertureMid: "Balanced (f/4.1–f/8.0)",
  exifApertureNarrow: "Narrow (> f/8.0)",
  exifApertureExactGroup: "Exact values in library",
  exifFilterIsoLabel: "ISO range",
  exifFilterAllIso: "All ISO ranges",
  exifIsoLow: "Low (ISO ≤ 200)",
  exifIsoMid: "Medium (ISO 201–800)",
  exifIsoHigh: "High (ISO 801–3200)",
  exifIsoVeryHigh: "Very high (ISO > 3200)",
  exifFilterUnknown: "No EXIF data",
  exifFilterSortLabel: "Sort by EXIF",
  exifFilterNoDataNote: "No photos with embedded camera EXIF tags were found in this library yet. Upload original camera or phone photos to populate manufacturer, aperture, and ISO filters.",
  exifFilterScanning: (n) => `Reading EXIF (${n})`,
  exifFilterActivePrefix: "Active EXIF filter",
  selectAll: "Select all",
  deselectAll: "Deselect all",
  indexing: (n) => `Indexing ${n}`,
  itemCount: (n) => (n === 1 ? "1 item" : `${n} items`),
  similarToPrefix: "Showing shots visually similar to",
  rankedForPrefix: "Ranked by visual match for",
  clearMatch: "Clear match",
  retry: "Retry",
  selectedCount: (n) => `${n} selected`,
  pickAction: "Pick",
  favoriteAction: "Favorite",
  archiveAction: "Archive",
  addToAlbumPlaceholder: "Add to album…",
  wrapInVault: "Wrap in Vault",
  confirmDeleteQuestion: "Remove permanently?",
  confirm: "Confirm",
  clear: "Clear",
  emptyDarkroomTitle: "Your darkroom is empty",
  emptyNoMatchTitle: "No matching items in this view",
  emptyCollectionTitle: "Nothing in this collection yet",
  emptyDarkroomBody: "Drop photos or videos anywhere on this window, or use Add Media to build your local library.",
  emptyCollectionBody: "Try clearing the active filter or drag cards from All Media onto this album in the sidebar.",
  tilePick: "Pick",
  tileArchived: "Archived",
  tileSimilar: "Similar",
  tileInspect: "Inspect",
  matchSuffix: "match",
  // Triage
  triageExit: "Exit",
  triageEmptyTitle: "No items to triage",
  triageEmptyBody: "Select another album or import photos and videos to begin keyboard triage.",
  backToLibrary: "Back to Library",
  findSimilar: "Find similar",
  exifButton: "EXIF",
  hideInspector: "Hide inspector",
  showInspector: "Show inspector",
  previousItem: "Previous item",
  nextItem: "Next item",
  loadingPreview: "Loading preview…",
  decisionHeading: "Decision",
  inboxStatus: "Inbox",
  favorited: "Favorited",
  markFavorite: "Mark favorite",
  dimensions: "Dimensions",
  fileSize: "File size",
  duration: "Duration",
  captured: "Captured",
  filename: "Filename",
  titleLabel: "Title",
  tagsLabel: "Tags",
  tagsPlaceholder: "coast, dusk, travel",
  notesLabel: "Notes",
  notesPlaceholder: "Add notes about this frame…",
  albumsHeading: "Albums",
  createAlbumsHint: "Create albums in the sidebar to assign.",
  deletePermanentQuestion: "Delete permanently?",
  deleteItem: "Delete item",
  triageLegend: "J / K or ← / → Step · P Pick · X Archive · F Favorite · I EXIF · 1–9 Album · S Similar · Z Undo",
  triageEscLegend: "Esc Library",
  // EXIF
  copyButton: "Copy",
  copiedButton: "Copied",
  readingExif: "Reading EXIF metadata…",
  noExifVideo: "Video files do not store still-camera EXIF headers. Showing captured file properties below.",
  noExifImage: "No embedded EXIF camera settings were found in this image file. Showing available capture date and file properties below.",
  shutterSpeed: "Shutter speed",
  aperture: "Aperture",
  iso: "ISO",
  focalLength: "Focal length",
  cameraAndCapture: "Camera & Capture",
  imageAndFile: "Image & File",
  captureDate: "Capture date",
  camera: "Camera",
  lens: "Lens",
  exposureProgram: "Exposure program",
  exposureBias: "Exposure bias",
  meteringMode: "Metering mode",
  whiteBalance: "White balance",
  flash: "Flash",
  gpsCoords: "GPS coordinates",
  format: "Format",
  aspectRatio: "Aspect ratio",
  colorSpace: "Color space",
  orientation: "Orientation",
  software: "Software",
  imported: "Imported",
  exifEscHint: "Press Esc or I to close",
  done: "Done",
  // Duplicates
  duplicatesTitle: "Duplicate & Similar Clusters",
  duplicatesSubtitle: (indexed, active) =>
    `Grouped by visual similarity across ${indexed} of ${active} active items`,
  matchThreshold: "Match threshold",
  indexPendingCount: (n) => `Index ${n} pending`,
  clusterTitle: (idx) => `Cluster ${idx}`,
  clusterMeta: (count, pct) => `${count} frames · peak ${pct} match`,
  keepBestArchiveOthers: "Keep best & archive others",
  suggestedBest: "Suggested best",
  picked: "Picked",
  keep: "Keep",
  noClustersNeedIndexTitle: "Index media to compare shots",
  noClustersTitle: "No similar clusters at this threshold",
  noClustersNeedIndexBody: "Duplicate review compares visual vectors computed from your photos and video poster frames.",
  noClustersBody: (pct) => `No active pairs scored ${pct} or higher. Lower the threshold slider to discover looser visual matches.`,
  indexPendingButton: "Index Pending Items",
  // Import & Export
  importTitle: "Import, Indexing & Backup",
  importSubtitle: "Your photos, videos, albums, and cached similarity vectors stay locally inside this browser. Export a manifest anytime to back up or transfer your organization.",
  totalMedia: "Total media",
  photosAndVideos: (p, v) => `${p} photos · ${v} videos`,
  indexedForSearch: "Indexed for search",
  estimatedSize: "Estimated media size",
  addPhotosVideos: "Add Photos & Videos",
  dropzoneTitle: "Drop photos or videos here, or click to browse",
  dropzoneSub: "Supports JPG, PNG, WebP, GIF, MP4, WebM, and MOV. Video poster frames are captured automatically.",
  visualSearchIndex: "Visual Search Index",
  indexPendingDesc: (n) => `${n} items still need vector indexing for natural search, find-similar, and duplicate grouping.`,
  indexReadyDesc: "All items in your local library are indexed and ready for instant semantic matching.",
  upToDate: "Up to date",
  exportWorkspaceTitle: "Export Workspace",
  exportWorkspaceDesc: "Saves all albums, pick/archive states, favorites, notes, tags, and cached search vectors as a single portable JSON file.",
  includeThumbs: "Include compact thumbnail previews",
  exportJsonBackup: "Export JSON Backup",
  importBackupTitle: "Import Backup",
  importBackupDesc: "Restore albums, labels, notes, and cached vectors from a previously exported Folio manifest file.",
  modeMerge: "Merge",
  modeReplace: "Replace",
  chooseJsonBackup: "Choose JSON Backup",
  starterSamplesTitle: "Starter Sample Photos",
  starterSamplesDesc: (n) => `${n} sample photographs are included so you can try triage and matching right away. Clear them anytime.`,
  confirmClear: "Confirm clear",
  clearSamplePhotos: "Clear sample photos",
  languageLabel: "Interface language",
  languageHint: "Czech is default with an instant switch to English.",
  // Transfer / Vault
  transferTitle: "Encrypted Transfer & Vault (.fvault)",
  transferSubtitle: "Wrap selected photos and videos directly in your browser into one AES-256-GCM encrypted file. Passwords and unencrypted bytes never leave your device.",
  tabWrap: "Wrap & Send",
  tabUnlock: "Unlock & Unpack",
  stepSelectFiles: "1. Choose files to protect",
  filterAllAlbums: "All albums",
  selectionSummary: (count, size) => `Selected: ${count} · ${size}`,
  noMediaToWrap: "No items match this filter. Switch filter or add media.",
  stepProtection: "2. Protection options",
  vaultNameLabel: "Package name",
  passwordLabel: "Vault password",
  passwordConfirmLabel: "Confirm password",
  passwordPlaceholder: "Enter a strong passphrase…",
  passwordMismatch: "Passwords do not match.",
  passwordWeak: "Weak password",
  passwordFair: "Fair password",
  passwordStrong: "Strong password",
  includeHintToggle: "Include unencrypted password hint",
  hintPlaceholder: "Short reminder without revealing the password",
  optStripExif: "Strip EXIF & GPS metadata",
  optStripExifDesc: "Re-encodes images before encryption so camera details and location tags are removed.",
  optChecksums: "SHA-256 integrity checksums",
  optChecksumsDesc: "Stores per-file hashes inside the vault and verifies them on unlock.",
  optExpiry: "Expiration timestamp",
  optExpiryDesc: "Optionally sets a date after which Folio refuses to unlock the vault.",
  optKeyfile: "Two-factor keyfile (.fkey)",
  optKeyfileDesc: "Mixes a random keyfile with your password. Both are required to open the package.",
  generateKeyfile: "Generate new .fkey",
  downloadKeyfile: "Download .fkey",
  uploadKeyfile: "Load .fkey",
  keyfileReady: (name) => `Keyfile ready: ${name}`,
  keyfileRequiredError: "Generate or load a keyfile (.fkey).",
  buildVaultButton: "Build encrypted vault (.fvault)",
  buildingVault: "Encrypting & wrapping…",
  vaultReadyTitle: "Vault ready to deliver",
  vaultFingerprint: "SHA-256 fingerprint",
  vaultProtectedWith: "Active protections",
  routesTitle: "3. Delivery routes",
  routeDownloadTitle: "Download .fvault package",
  routeDownloadDesc: "Portable encrypted file for USB, Syncthing, LocalSend, mesh nodes, or any cloud folder.",
  routeDownloadBtn: "Download .fvault",
  routeShareTitle: "Share via device",
  routeShareDesc: "Hands the encrypted file directly to the system share sheet (Nearby, AirDrop, cloud, or mesh apps).",
  routeShareBtn: "Share file",
  routeShareUnsupported: "This browser does not support file sharing. Download the .fvault package instead.",
  routeEndpointTitle: "Push directly to HTTPS endpoint",
  routeEndpointDesc: "Uploads the already-encrypted bytes directly from the browser (PUT/POST) to your WebDAV, cloud, or mesh relay.",
  endpointUrlPlaceholder: "https://cloud.example.com/upload/package.fvault",
  endpointTokenPlaceholder: "Optional Bearer token (kept in memory only)",
  endpointMethodLabel: "Method",
  endpointHttpWarning: "Notice: HTTP transport is unencrypted. HTTPS is recommended (the .fvault itself remains encrypted).",
  endpointPushBtn: "Push encrypted package",
  endpointPushing: "Uploading…",
  endpointPushSuccess: (status) => `Uploaded successfully (HTTP ${status}).`,
  routeCurlTitle: "Terminal / mesh relay command",
  routeCurlDesc: "Copy a curl command to upload your downloaded .fvault file to a server or local mesh bridge.",
  copyCommandBtn: "Copy command",
  unlockDropTitle: "Drop a .fvault file here, or click to choose",
  unlockDropSub: "Decryption and integrity verification run strictly locally in your browser.",
  unlockHeaderTitle: "Encrypted package header",
  unlockRequiresKeyfile: "Requires keyfile (.fkey)",
  unlockHasExpiry: "Includes expiration limit",
  unlockHintLabel: "Hint",
  unlockPasswordLabel: "Vault password",
  unlockKeyfileLabel: "Keyfile (.fkey)",
  unlockBtn: "Unlock & verify",
  unlockingBtn: "Decrypting…",
  unlockExpiredError: (date) => `This vault expired on ${date}.`,
  unlockFilesTitle: (n) => `Unlocked files (${n})`,
  integrityVerified: "SHA-256 verified",
  integrityFailed: "Checksum mismatch",
  integritySkipped: "No checksum",
  downloadFile: "Download",
  importToLibrary: "Import all to Library",
  importedToLibrary: (n) => `Imported ${n} file(s) from vault to Library.`,
  invalidVaultFile: "Invalid .fvault package file.",
  globalDropTitle: "Drop photos & videos to import",
  globalDropSub: "Saved locally inside your browser workspace",
  loadingWorkspace: "Loading Folio workspace…",
  undo: "Undo",
  dismiss: "Dismiss",
  dateLocale: "en-US",
  // Studio Editor & Converter
  editInStudio: "Edit",
  studioEmptyTitle: "Choose a photo or video to enhance & convert",
  studioEmptyBody: "Pick an item from the strip below or open a file from disk. All editing and conversion run locally inside your browser.",
  studioOpenLocal: "Open local file",
  studioSwitchMedia: "Library media",
  studioTabEnhance: "Enhance",
  studioTabDesign: "Design",
  studioTabConvert: "Convert",
  studioPresets: "Quick presets",
  studioPresetOriginal: "Original",
  studioPresetAuto: "Auto",
  studioPresetVivid: "Vivid",
  studioPresetMoody: "Moody",
  studioPresetGolden: "Golden Hour",
  studioPresetFilm: "Soft Film",
  studioPresetBw: "B&W Classic",
  studioPresetCrisp: "Crisp Detail",
  studioPresetClarendon: "Clarendon",
  studioPresetGingham: "Gingham",
  studioPresetMoon: "Moon B&W",
  studioPresetLark: "Lark",
  studioPresetJuno: "Juno",
  studioPresetAden: "Aden",
  studioPresetValencia: "Valencia",
  studioPresetTealOrange: "Cinematic Teal & Orange",
  studioPresetTechnicolor: "Technicolor 1950s",
  studioPresetPolaroid: "Polaroid Retro",
  studioPresetCyberpunk: "Cyberpunk Neon",
  studioPresetNoir: "Noir Velvet",
  studioPresetKodachrome: "Kodachrome Slide",
  studioPresetSuper8: "Super 8mm Vintage",
  studioClarity: "Structure & Clarity",
  studioDepthTexture: "Depth Texture & Tilt-Shift",
  studioResetAll: "Reset all",
  studioBeforeAfter: "Before / After",
  studioOriginalLabel: "Original",
  studioEnhancedLabel: "Enhanced",
  studioBrightness: "Brightness",
  studioContrast: "Contrast",
  studioSaturation: "Saturation",
  studioWarmth: "Warmth",
  studioExposure: "Exposure",
  studioFade: "Matte fade",
  studioSharpen: "Sharpen",
  studioBlur: "Blur",
  studioVignette: "Vignette",
  studioGrain: "Film grain",
  studioGrayscale: "Grayscale",
  studioSepia: "Sepia",
  studioTransform: "Rotate & crop",
  studioRotateLeft: "Rotate left",
  studioRotateRight: "Rotate right",
  studioFlipH: "Flip horizontal",
  studioFlipV: "Flip vertical",
  studioCropAspect: "Crop aspect",
  studioAspectOriginal: "Original",
  studioFrameBorder: "Frame border",
  studioBorderWidth: "Border width",
  studioBorderColor: "Border color",
  studioWatermark: "Watermark / caption",
  studioWatermarkPlaceholder: "e.g. © Your Name or date",
  studioWatermarkPos: "Position",
  studioPosBR: "Bottom right",
  studioPosBL: "Bottom left",
  studioPosTR: "Top right",
  studioPosTL: "Top left",
  studioPosCenter: "Center",
  studioWatermarkSize: "Text size",
  studioWatermarkOpacity: "Opacity",
  studioWatermarkColor: "Text color",
  studioConvertImageTitle: "Image conversion & resolution",
  studioConvertVideoTitle: "Video conversion & resolution",
  studioOutputFormat: "Output format",
  studioQuality: "Quality",
  studioResolution: "Resolution",
  studioResOriginal: "Original",
  studioResCustom: "Custom",
  studioWidth: "Width (px)",
  studioHeight: "Height (px)",
  studioLockAspect: "Lock aspect ratio",
  studioEstimatedSize: "Output size",
  studioVideoFps: "Frame rate",
  studioVideoBitrate: "Bitrate",
  studioVideoTrim: "Trim duration",
  studioTrimStart: "Start",
  studioTrimEnd: "End",
  studioKeepAudio: "Keep audio track",
  studioDownloadBtn: "Download output",
  studioSaveCopyBtn: "Save copy to Library",
  studioConverting: "Converting…",
  studioCancelConvert: "Cancel",
  studioExportSuccess: (name) => `Prepared ${name} for download.`,
  studioSavedToLibrary: (name) => `Saved copy "${name}" to Library.`,
  studioVideoUnsupported: "This browser does not support video conversion via MediaRecorder.",
  studioVideoNote: "Video conversion runs in real time inside your browser and applies your active filters, crop, and border.",
  studioSourceMeta: "Source",
  studioOutputMeta: "Output",
  studioRenderFailed: "Could not render or convert this file.",
  studioImageOnlyWarning: "Sharpen and film grain are skipped during video conversion for smooth speed.",
  // Glass / Transparency & Blur
  glassButton: "Glass",
  glassTitle: "Transparency & blur",
  glassToggleLabel: "Transparent mode",
  glassEnableHint: "Enables translucent frosted panels with adjustable backdrop blur (photos and videos stay crisp and opaque).",
  glassOpacityLabel: "Panel opacity",
  glassBlurLabel: "Blur level",
  glassReset: "Reset",
  // AI Auto-Tagging & Suggestions
  tagSuggestionsView: "Tag Suggestions",
  aiTagButton: "AI Tags",
  aiTagScanning: (n) => `Tagging ${n}`,
  aiTagSingleButton: "Suggest tags",
  aiTagRescanButton: "Rescan tags",
  aiTagScanningSingle: "Analyzing frame…",
  aiTagPendingTitle: "Pending tag suggestions",
  aiTagPendingCount: (n) => (n === 1 ? "1 suggested" : `${n} suggested`),
  aiTagPendingHint: "Click a tag to approve into final tags, or × to dismiss.",
  aiTagApproveAll: "Approve all",
  aiTagDismissAll: "Dismiss all",
  aiTagApproveOne: (tag) => `Approve tag "${tag}"`,
  aiTagDismissOne: (tag) => `Dismiss tag "${tag}"`,
  aiTagReviewBanner: (items, tags) =>
    `${items} ${items === 1 ? "item awaits" : "items await"} review (${tags} ${tags === 1 ? "suggestion" : "suggestions"})`,
  aiTagEmptySuggestions: "No pending tag suggestions right now. Select photos in Library or trigger a scan from Triage.",
  aiTagSectionTitle: "AI Tag Suggestions (manual)",
  aiTagSectionDesc: (untagged, pendingItems) =>
    `${untagged} items have no approved tags yet · ${pendingItems} awaiting suggestion review. Scans run strictly on demand and always generate detailed Czech tags (up to 10 per frame).`,
  aiTagScanUntaggedBtn: (n) => `Scan untagged (${n})`,
  aiTagClearPendingBtn: "Dismiss all pending",
  aiTagAllTagged: "All items tagged",
  aiTagNoNewToast: "AI found no new tags to suggest (already present or empty).",
  aiTagGeneratedToast: (items, tags) =>
    `Staged ${tags} Czech tag suggestion(s) across ${items} item(s) for review.`,
  aiTagApprovedToast: (n) => `Approved ${n} tag(s).`,
  aiTagDismissedToast: (n) => `Dismissed ${n} suggestion(s).`,
  aiTagErrorPrefix: "AI tagging failed",
  aiTagManualNote: "Always Czech · saved pending approval",
  // Storage Breakdown Widget
  storageTitle: "Local Storage Breakdown (IndexedDB)",
  storageSubtitle: "Real size of media blobs, thumbnails, and search metadata stored inside this browser.",
  storageRefresh: "Refresh",
  storageStatusPersistent: "Persistent",
  storageStatusBestEffort: "Best-effort",
  storageQuotaUsedSuffix: "of browser quota",
  storageQuotaUnavailable: "Browser quota estimate unavailable",
  storageAvailableLabel: "Available",
  storageFolioDataLabel: "Folio data",
  storageCatPhotos: "Photos",
  storageCatVideos: "Videos",
  storageCatThumbs: "Thumbnails",
  storageCatMetadata: "Metadata & vectors",
  storageRequestPersistBtn: "Request persistent storage",
  storageAlreadyPersistent: "Storage is protected from automatic browser eviction.",
  storagePersistGranted: "Browser granted persistent storage for Folio.",
  storagePersistDenied: "Browser kept best-effort storage mode. Keep regular JSON or .fvault backups.",
  storagePersistUnsupported: "This browser does not support requesting persistent storage.",
  starterSamplesCount: (n) => `Clear ${n} sample photos?`,
  // PWA Install Card
  pwaCardTitle: "Install Folio as an App",
  pwaReadyDesc: "Launch Folio in its own standalone window on desktop or mobile with offline access to your local library.",
  pwaIosDesc: "Add Folio to your iPhone or iPad Home Screen for a full-screen offline experience.",
  pwaInstalledDesc: "Folio is running as an installed app with offline app-shell caching active.",
  pwaBrowserHintDesc: "To install onto your device, open Folio in Chrome, Edge, or Safari and choose Install app.",
  pwaInstallButton: "Install Folio",
  pwaInstalledLabel: "Installed",
  pwaIosButton: "iOS instructions",
  pwaIosModalTitle: "Install on iPhone / iPad",
  pwaIosStep1: "Tap the Share button in Safari’s toolbar",
  pwaIosStep2: "Scroll down and choose Add to Home Screen.",
  pwaIosStep3: "Tap Add in the top-right corner to finish.",
  pwaOfflineNotice: "Offline mode — browsing, albums, triage, Studio, and .fvault work locally. AI search & tagging need a connection.",
  // Desktop PWA Help Modal
  pwaDesktopHelpButton: "Windows / macOS guide",
  pwaDesktopModalTitle: "Install Folio on your computer",
  pwaDesktopModalSubtitle: "Step-by-step instructions to run Folio as a standalone desktop app with offline support.",
  pwaDesktopIframeTip: "You are viewing Folio inside an embedded preview. Open it in its own browser tab first so the install option appears.",
  pwaDesktopCopyUrl: "Copy link",
  pwaDesktopCopied: "Link copied",
  pwaDesktopOsWindows: "Windows",
  pwaDesktopOsMac: "macOS",
  pwaDesktopNoteTitle: "Where your media is stored",
  pwaDesktopNoteBody: "Your photos, videos, and albums stay stored locally in IndexedDB inside the browser you install from. Use JSON backup or encrypted .fvault packages to move your library between devices.",
  pwaWinChromeSteps: [
    "Open Folio in Google Chrome in a regular (non-Incognito) window.",
    "Click the monitor-with-arrow Install Folio icon on the right side of the address bar.",
    "If you don’t see the icon, open the ⋮ menu (top right) → Cast, save, and share → Install page as app…",
    "Click Install to confirm. Folio opens in its own window and is added to the Start menu (right-click to pin to the Taskbar).",
  ],
  pwaWinEdgeSteps: [
    "Open Folio in Microsoft Edge in a regular window.",
    "Click the App available icon on the right side of the address bar.",
    "Alternatively, open the ⋯ menu (top right) → Apps → Install this site as an app.",
    "Click Install, then choose whether to pin the shortcut to your Taskbar, Start menu, or Desktop.",
  ],
  pwaMacChromeSteps: [
    "Open Folio in Google Chrome in a regular window.",
    "Click the Install Folio icon on the right side of the address bar.",
    "Or open the ⋮ menu (top right) → Cast, save, and share → Install page as app…",
    "Click Install. Folio is placed in Applications (Chrome Apps) and can be pinned right to your Dock.",
  ],
  pwaMacEdgeSteps: [
    "Open Folio in Microsoft Edge in a regular window.",
    "Click the App available icon on the right side of the address bar.",
    "Or open the ⋯ menu (top right) → Apps → Install this site as an app.",
    "Click Install to confirm. Folio runs in its own window and can be kept in your Dock.",
  ],
  pwaMacSafariSteps: [
    "Open Folio in Safari on macOS Sonoma (14) or newer.",
    "In the top menu bar, choose File → Add to Dock… (or click the Share button → Add to Dock).",
    "Confirm the name “Folio” and click Add.",
    "Folio appears in your Dock and launches in its own focused window without browser toolbars.",
  ],
  pwaMacSafariNote: "Note: Add to Dock requires macOS Sonoma (14) or later. On older macOS versions, install via Chrome or Edge.",
  pwaWinChromeHint: "Chrome 114+ · Start menu & Taskbar",
  pwaWinEdgeHint: "Edge · Start menu, Desktop & Taskbar",
  pwaMacChromeHint: "Chrome · Launchpad & Dock",
  pwaMacEdgeHint: "Edge · Standalone window & Dock",
  pwaMacSafariHint: "Safari 17+ · macOS Sonoma and newer",
  pwaCloseButton: "Close guide",
  // Sort & Decision 2 (personal, no stats clutter)
  sortQuality: "Quality (AI)",
  decisionButton: "Evaluate with AI",
  decisionSingleButton: "Evaluate photo",
  decisionRescanButton: "Re-evaluate",
  decisionEvaluating: (count) => `Evaluating (${count})…`,
  decisionEvaluatingSingle: "Evaluating…",
  decisionSectionTitle: "Personal AI check",
  decisionKeepLabel: "Worth keeping",
  decisionReviewLabel: "Worth reviewing",
  decisionArchiveLabel: "Better in archive",
  decisionApplyPick: "Mark as Pick",
  decisionApplyArchive: "Move to Archive",
  decisionQualityLevels: ["Poor", "Below average", "Good", "Excellent"],
  decisionCategoryNames: {
    architecture: "Architecture",
    food: "Food",
    interior: "Interior",
    landscape: "Landscape",
    nature: "Nature",
    other: "Other",
    portrait: "Portrait",
    product: "Product",
    street: "Street",
  },
  decisionDoneToast: (count) =>
    count === 1 ? "Photo evaluated." : `Evaluated ${count} photos.`,
  decisionErrorPrefix: "AI evaluation",
  decisionAppliedPickToast: "Marked as Pick.",
  decisionAppliedArchiveToast: "Moved to Archive.",
  // Animate photo to video (Gemini Omni 1.2 Flash)
  studioTabAnimate: "Animate",
  animateButtonTriage: "Animate to video",
  animateModalTitle: "Animate photo to video",
  animateUploadButton: "Upload photo",
  animateReplaceButton: "Change photo",
  animateNoPhotoHint: "Pick a photo from your library or upload an image from your computer.",
  animatePromptLabel: "How the scene should move",
  animatePromptPlaceholder: "e.g. Gentle camera drift, breeze moving the leaves, soft golden light…",
  animatePresetSubtle: "Subtle drift",
  animatePresetLight: "Light & breeze",
  animatePresetZoom: "Slow zoom",
  animatePresetSubtleText:
    "Subtle slow handheld drift keeping the subject sharp and natural with realistic motion.",
  animatePresetLightText:
    "Gentle breeze moving natural details while soft warm light shifts slowly across the scene.",
  animatePresetZoomText:
    "Smooth cinematic slow push-in toward the main subject with natural depth and calm atmosphere.",
  animateAspectLabel: "Aspect ratio",
  animateAspectLandscape: "16:9 landscape",
  animateAspectPortrait: "9:16 portrait",
  animateDurationLabel: "Length",
  animateGenerateButton: "Create video",
  animateGeneratingTitle: "Creating video…",
  animateGeneratingHint: "Generation usually takes 30–120 seconds. Please keep this view open.",
  animateDownloadButton: "Download MP4",
  animateSaveToLibraryButton: "Save to library",
  animateSavedToLibrary: "Video saved to your library.",
  animateRetryButton: "Create another",
  animateErrorPrefix: "Video generation failed",
  animateVideoOnlyHint: "Only still photos can be animated. Select or upload an image.",
  // Localized MediaTile aria & tooltips
  tileSimilarTooltip: "Find similar shots (S)",
  tilePickTooltip: "Toggle Pick (P)",
  tileFavoriteTooltip: "Toggle Favorite (F)",
  tileSelectLabel: (title) => `Select ${title}`,
  tileDeselectLabel: (title) => `Deselect ${title}`,
  // 3D Shaped Visual Previewer
  preview3dTitle: "3D Visual Previewer",
  preview3dControlsLabel: "3D stage controls",
  preview3dHideControls: "Hide controls (H)",
  preview3dShowControls: "Show controls (H)",
  preview3dTabShape: "Shape",
  preview3dTabFinish: "Finish & Light",
  preview3dTabMotion: "Motion & Camera",
  preview3dTabMedia: "Media",
  preview3dShapeObsidian: "Obsidian Loop",
  preview3dShapeMonolith: "Kinetic Frame",
  preview3dShapeOrbital: "Orbital Lens",
  preview3dShapeRibbon: "Cinema Ribbon",
  preview3dShapeCrystal: "Faceted Cage",
  preview3dFinishObsidian: "Obsidian",
  preview3dFinishTitanium: "Brushed Titanium",
  preview3dFinishGlass: "Studio Glass",
  preview3dFinishBrass: "Warm Brass",
  preview3dLighting: "Light",
  preview3dLightDarkroom: "Darkroom",
  preview3dLightGallery: "Warm Gallery",
  preview3dLightSilver: "Cool Silver",
  preview3dExplode: "Explode",
  preview3dPlay: "Animate",
  preview3dPause: "Pause",
  preview3dSpeed: "Speed",
  preview3dOrganicPulse: "Organic Breath",
  preview3dCamera: "Camera",
  preview3dCamHero: "Hero",
  preview3dCamCloseup: "Close-Up",
  preview3dCamTop: "Top",
  preview3dCamSide: "Side",
  preview3dResetView: "Reset camera (R)",
  preview3dCapturePng: "Save 3D render (PNG)",
  preview3dUploadPhoto: "Upload photo",
  preview3dFallbackTitle: "3D WebGL preview unavailable",
  preview3dFallbackBody: "Your browser paused or disabled WebGL. Showing a static preview.",
  preview3dPhysics: "Physics & Bounce",
  preview3dSpawnBall: "Spawn Ball",
  preview3dClearPhysics: "Clear Balls",
  preview3dPhysicsHint: "Click the 3D stage to shoot bouncing physics spheres",
  preview3dGravity: "Gravity",
  preview3dGravityMoon: "Moon (-1.6)",
  preview3dGravityEarth: "Earth (-9.8)",
  preview3dGravityJupiter: "Jupiter (-24.8)",
  preview3dGravityZero: "Zero-G",
  preview3dGravityUp: "Up (+9.8)",
  preview3dExplosionImpulse: "Explosion Impulse",
};

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: Translations;
}

const I18nContext = createContext<I18nContextValue>({
  locale: "cs",
  setLocale: () => {},
  t: CS,
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => loadInitialLocale());

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const t = locale === "cs" ? CS : EN;

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = t.appTitle;
  }, [locale, t.appTitle]);

  return (
    <I18nContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale } = useI18n();
  return (
    <div
      role="group"
      aria-label="Language switch"
      className={`inline-flex items-center rounded-lg border border-[#262930] bg-[#111214] p-0.5 ${
        compact ? "text-[11px]" : "text-xs"
      }`}
    >
      {(["cs", "en"] as Locale[]).map((code) => {
        const active = locale === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLocale(code)}
            className={`rounded-md px-2 py-1 font-mono font-medium uppercase transition-colors cursor-pointer whitespace-nowrap ${
              active ? "bg-[#252831] text-[#F2B705]" : "text-[#9499A3] hover:text-[#F2F3F5]"
            }`}
          >
            {code}
          </button>
        );
      })}
    </div>
  );
}
