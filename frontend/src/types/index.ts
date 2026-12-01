export type HouseCode = 'LOK_SABHA' | 'RAJYA_SABHA';

export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
  script: string;
}

export interface PoliticalParty {
  id: string;
  shortName: string;
  fullName: string;
  colorHex: string;
  alliance: string;
}

export interface StateInfo {
  id: string;
  code: string;
  name: string;
  region: string;
  isUnionTerr: boolean;
}

export interface Constituency {
  id: string;
  name: string;
  reservedCategory: string;
  stateId: string;
}

export interface ParliamentHouse {
  id: string;
  code: HouseCode;
  name: string;
  nativeName?: string;
  totalStrength: number;
  chamberCapacity: number;
  description?: string;
}

export interface AvatarConfig {
  genderStyle?: 'masculine' | 'feminine';
  skinTone?: string;
  hairStyle?: string;
  hairColor?: string;
  glasses?: string;
  facialHair?: string;
  attire?: string;
  jacketColor?: string;
  accentColor?: string;
  bindi?: boolean;
}

export interface MPAvatar {
  id: string;
  mpId: string;
  style: string;
  customAvatarUrl?: string | null;
  svgConfigJson: string;
}

export interface ParliamentSeat {
  id: string;
  houseId: string;
  seatNumber: string;
  seatLabel: string;
  block: 'TREASURY' | 'OPPOSITION' | 'CENTER' | 'SPEAKER_DAIS';
  rowNumber: number;
  seatInRow: number;
  coordX: number;
  coordY: number;
  angleDeg: number;
  isVerified: boolean;
  notes?: string | null;
  mpId?: string | null;
  mp?: MP | null;
}

export interface MP {
  id: string;
  mpCode: string;
  honorific?: string | null;
  fullName: string;
  officialPhotoUrl?: string | null;
  biography?: string | null;
  officialProfileUrl?: string | null;
  termLabel: string;
  isActive: boolean;
  isVerifiedData: boolean;
  house: ParliamentHouse;
  party: PoliticalParty;
  state: StateInfo;
  constituency: Constituency;
  avatar?: MPAvatar | null;
  seat?: ParliamentSeat | null;
  _count?: { speeches: number };
}

export interface TranscriptEntry {
  id: string;
  sequenceIndex: number;
  languageCode: string;
  text: string;
  confidence: number;
  speakerLabel: string;
  isAiGenerated: boolean;
  timestamp: string;
  translations: Record<string, { text: string; confidence: number; provider: string }>;
}

export interface ActiveSpeaker {
  mpId: string | null;
  mpCode?: string;
  fullName: string;
  partyShort?: string;
  partyColor?: string;
  constituency?: string;
  state?: string;
  seatNumber?: string | null;
  seatVerified?: boolean;
  coordX?: number;
  coordY?: number;
  avatarConfig?: string | null;
  customAvatarUrl?: string | null;
  officialPhotoUrl?: string | null;
  isUnknownSpeaker: boolean;
  verificationStatus: string;
  confidence: number;
  diarizationLabel: string;
  startedAt: string;
}

export interface ActiveHouseState {
  houseCode: HouseCode;
  sessionStatus: string;
  streamStatus: string;
  isDemo: boolean;
  currentSpeaker: ActiveSpeaker | null;
  activeSpeechId: string | null;
  liveTranscripts: TranscriptEntry[];
  recentSpeakers: Array<{
    mpId: string | null;
    fullName: string;
    partyShort?: string;
    partyColor?: string;
    isUnknownSpeaker: boolean;
    verificationStatus: string;
    confidence: number;
    startedAt: string;
    topic?: string;
  }>;
}

export interface UserInfo {
  id: string;
  email: string;
  fullName: string;
  preferredLang: string;
  role: string;
}
