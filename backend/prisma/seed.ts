import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { PrismaClient, HouseCode, SessionStatus, StreamStatus, VerificationStatus, ReviewStatus } from '@prisma/client';

const prisma = new PrismaClient();

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const PARTY_META: Record<string, { fullName: string; colorHex: string; alliance: string }> = {
  BJP: { fullName: 'Bharatiya Janata Party', colorHex: '#F97316', alliance: 'NDA' },
  INC: { fullName: 'Indian National Congress', colorHex: '#0284C7', alliance: 'INDIA' },
  SP: { fullName: 'Samajwadi Party', colorHex: '#E11D48', alliance: 'INDIA' },
  AITC: { fullName: 'All India Trinamool Congress', colorHex: '#10B981', alliance: 'INDIA' },
  DMK: { fullName: 'Dravida Munnetra Kazhagam', colorHex: '#DC2626', alliance: 'INDIA' },
  TDP: { fullName: 'Telugu Desam Party', colorHex: '#EAB308', alliance: 'NDA' },
  'JD(U)': { fullName: 'Janata Dal (United)', colorHex: '#16A34A', alliance: 'NDA' },
  SHSUBT: { fullName: 'Shiv Sena (Uddhav Balasaheb Thackeray)', colorHex: '#C2410C', alliance: 'INDIA' },
  NCPSP: { fullName: 'Nationalist Congress Party – Sharadchandra Pawar', colorHex: '#0D9488', alliance: 'INDIA' },
  SHS: { fullName: 'Shiv Sena', colorHex: '#EA580C', alliance: 'NDA' },
  'LJP (RV)': { fullName: 'Lok Janshakti Party (Ram Vilas)', colorHex: '#22C55E', alliance: 'NDA' },
  YSRCP: { fullName: 'Yuvajana Sramika Rythu Congress Party', colorHex: '#2563EB', alliance: 'OTHER' },
  RJD: { fullName: 'Rashtriya Janata Dal', colorHex: '#15803D', alliance: 'INDIA' },
  'CPI(M)': { fullName: 'Communist Party of India (Marxist)', colorHex: '#B91C1C', alliance: 'INDIA' },
  CPI: { fullName: 'Communist Party of India', colorHex: '#991B1B', alliance: 'INDIA' },
  'CPI(ML) (L)': { fullName: 'Communist Party of India (Marxist-Leninist) Liberation', colorHex: '#7F1D1D', alliance: 'INDIA' },
  AAP: { fullName: 'Aam Aadmi Party', colorHex: '#0EA5E9', alliance: 'INDIA' },
  JMM: { fullName: 'Jharkhand Mukti Morcha', colorHex: '#047857', alliance: 'INDIA' },
  'JD(S)': { fullName: 'Janata Dal (Secular)', colorHex: '#15803D', alliance: 'NDA' },
  IUML: { fullName: 'Indian Union Muslim League', colorHex: '#059669', alliance: 'INDIA' },
  VCK: { fullName: 'Viduthalai Chiruthaigal Katchi', colorHex: '#4F46E5', alliance: 'INDIA' },
  JnP: { fullName: 'Janasena Party', colorHex: '#B91C1C', alliance: 'NDA' },
  RLD: { fullName: 'Rashtriya Lok Dal', colorHex: '#65A30D', alliance: 'NDA' },
  JKN: { fullName: 'Jammu & Kashmir National Conference', colorHex: '#BE123C', alliance: 'INDIA' },
  AIMIM: { fullName: 'All India Majlis-e-Ittehadul Muslimeen', colorHex: '#065F46', alliance: 'OTHER' },
  BJD: { fullName: 'Biju Janata Dal', colorHex: '#059669', alliance: 'OTHER' },
  NCP: { fullName: 'Nationalist Congress Party', colorHex: '#0F766E', alliance: 'NDA' },
  AGP: { fullName: 'Asom Gana Parishad', colorHex: '#D97706', alliance: 'NDA' },
  UPPL: { fullName: 'United People\'s Party Liberal', colorHex: '#CA8A04', alliance: 'NDA' },
  HAMS: { fullName: 'Hindustani Awam Morcha (Secular)', colorHex: '#9A3412', alliance: 'NDA' },
  ADS: { fullName: 'Apna Dal (Soneylal)', colorHex: '#7C3AED', alliance: 'NDA' },
  AJSUP: { fullName: 'AJSU Party', colorHex: '#F59E0B', alliance: 'NDA' },
  SAD: { fullName: 'Shiromani Akali Dal', colorHex: '#1D4ED8', alliance: 'OTHER' },
  MDMK: { fullName: 'Marumalarchi Dravida Munnetra Kazhagam', colorHex: '#991B1B', alliance: 'INDIA' },
  RCP: { fullName: 'Revolutionary Socialist Party', colorHex: '#DC2626', alliance: 'INDIA' },
  KEC: { fullName: 'Kerala Congress', colorHex: '#0369A1', alliance: 'INDIA' },
  SKM: { fullName: 'Sikkim Krantikari Morcha', colorHex: '#EF4444', alliance: 'NDA' },
  ZPM: { fullName: 'Zoram People\'s Movement', colorHex: '#0891B2', alliance: 'OTHER' },
  RLP: { fullName: 'Rashtriya Loktantrik Party', colorHex: '#0284C7', alliance: 'INDIA' },
  ASPKR: { fullName: 'Aazad Samaj Party (Kanshi Ram)', colorHex: '#4338CA', alliance: 'OTHER' },
  BHRTADVSIP: { fullName: 'Bharat Adivasi Party', colorHex: '#0D9488', alliance: 'OTHER' },
  IND: { fullName: 'Independent', colorHex: '#64748B', alliance: 'OTHER' },
  NOM: { fullName: 'Nominated Member', colorHex: '#475569', alliance: 'OTHER' },
};

const STATE_REGION: Record<string, { code: string; region: string; ut?: boolean }> = {
  'Andaman Nicobar Islands': { code: 'AN', region: 'Islands', ut: true },
  'Andhra Pradesh': { code: 'AP', region: 'South' },
  'Arunachal Pradesh': { code: 'AR', region: 'Northeast' },
  Assam: { code: 'AS', region: 'Northeast' },
  Bihar: { code: 'BR', region: 'East' },
  Chandigarh: { code: 'CH', region: 'North', ut: true },
  Chhattisgarh: { code: 'CG', region: 'Central' },
  'Dadra Nagar Haveli': { code: 'DN', region: 'West', ut: true },
  'Daman Diu': { code: 'DD', region: 'West', ut: true },
  Delhi: { code: 'DL', region: 'North', ut: true },
  'NCT of Delhi': { code: 'DL', region: 'North', ut: true },
  Goa: { code: 'GA', region: 'West' },
  Gujarat: { code: 'GJ', region: 'West' },
  Haryana: { code: 'HR', region: 'North' },
  'Himachal Pradesh': { code: 'HP', region: 'North' },
  'Jammu Kashmir': { code: 'JK', region: 'North', ut: true },
  Jharkhand: { code: 'JH', region: 'East' },
  Karnataka: { code: 'KA', region: 'South' },
  Kerala: { code: 'KL', region: 'South' },
  Ladakh: { code: 'LA', region: 'North', ut: true },
  Lakshadweep: { code: 'LD', region: 'Islands', ut: true },
  'Madhya Pradesh': { code: 'MP', region: 'Central' },
  Maharashtra: { code: 'MH', region: 'West' },
  Manipur: { code: 'MN', region: 'Northeast' },
  Meghalaya: { code: 'ML', region: 'Northeast' },
  Mizoram: { code: 'MZ', region: 'Northeast' },
  Nagaland: { code: 'NL', region: 'Northeast' },
  Odisha: { code: 'OD', region: 'East' },
  Pondicherry: { code: 'PY', region: 'South', ut: true },
  Punjab: { code: 'PB', region: 'North' },
  Rajasthan: { code: 'RJ', region: 'North' },
  Sikkim: { code: 'SK', region: 'Northeast' },
  'Tamil Nadu': { code: 'TN', region: 'South' },
  Telangana: { code: 'TS', region: 'South' },
  Tripura: { code: 'TR', region: 'Northeast' },
  'Uttar Pradesh': { code: 'UP', region: 'North' },
  Uttarakhand: { code: 'UK', region: 'North' },
  'West Bengal': { code: 'WB', region: 'East' },
  Nominated: { code: 'NOM', region: 'National' },
};

function generateAvatarConfig(fullName: string, partyColor: string, stateName: string) {
  const h = hashStr(fullName);
  const femaleHint = /\b(Smt\.|Kumari|Kanimozhi|Mahua|Supriya|Nirmala|Dimple|Priyanka|Harsimrat|Sudha|P\. T\.|Jaya|Aparajita|Bansuri|Shobha|Sangeeta|Pratima|Sayani|Mala|Kriti|Savitri|Sandhya|Raksha|Varsha|Praniti|Tamizhachi|Jothimani|Rani|Sudha R|Kavya|Geniben|Nimuben|Poonamben|Kangna|Annpurna|Joba|Selja|Sanjna|Manju|Mahima|Misha|Lovely|Shambhavi|Veena|Iqra|Priya|Ruchi|Hemamalini|Anupriya|Rachna|Satabdi|Kakoli|Sharmila|June|Sajda|Thanuja|Purandheshwari|Shabari|Kalaben|Jyotsna|Roop|Kamlesh Jangde|Bijuli|Smita|Dinesh|Malvika|Anita|Bharti|Lata|Himadri)\b/i.test(
    fullName
  );
  const skinTones = ['#E8B896', '#D99B72', '#C68256', '#B56E42', '#F0C5A3'];
  const hairColors = ['#1E293B', '#334155', '#475569', '#64748B', '#0F172A'];
  const attires = femaleHint
    ? ['saree-blazer', 'saree-classic', 'kurta-shawl']
    : ['kurta-nehru-jacket', 'bandhgala', 'kurta-angavastram', 'formal-blazer'];

  const isSouth = ['Tamil Nadu', 'Kerala', 'Karnataka', 'Andhra Pradesh', 'Telangana', 'Pondicherry'].includes(stateName);

  return JSON.stringify({
    genderStyle: femaleHint ? 'feminine' : 'masculine',
    skinTone: skinTones[h % skinTones.length],
    hairStyle: femaleHint
      ? ['bun', 'shoulder-parted', 'wavy-bob'][h % 3]
      : ['side-part', 'silver-crown', 'neat-crop', 'receding-classic'][h % 4],
    hairColor: h % 3 === 0 ? '#64748B' : hairColors[h % hairColors.length],
    glasses: h % 3 === 1 ? 'classic-frame' : h % 7 === 0 ? 'round-gold' : 'none',
    facialHair: femaleHint ? 'none' : h % 4 === 0 ? 'full-beard' : h % 4 === 1 ? 'mustache' : 'clean',
    attire: isSouth && !femaleHint && h % 2 === 0 ? 'kurta-angavastram' : attires[h % attires.length],
    jacketColor: ['#1E293B', '#334155', '#78350F', '#1E3A8A', '#7C2D12', '#3F3F46'][h % 6],
    accentColor: partyColor,
    bindi: femaleHint && h % 2 === 0,
  });
}

function buildHemicycleSeats(
  totalSeats: number,
  housePrefix: string,
  rowCapacities: number[]
): Array<{
  seatNumber: string;
  seatLabel: string;
  block: string;
  rowNumber: number;
  seatInRow: number;
  coordX: number;
  coordY: number;
  angleDeg: number;
}> {
  const seats: Array<{
    seatNumber: string;
    seatLabel: string;
    block: string;
    rowNumber: number;
    seatInRow: number;
    coordX: number;
    coordY: number;
    angleDeg: number;
  }> = [];

  const centerX = 600;
  const centerY = 560;
  const minRadius = 155;
  const radiusStep = 34;

  let seq = 1;
  for (let r = 0; r < rowCapacities.length && seq <= totalSeats; r++) {
    const cap = Math.min(rowCapacities[r], totalSeats - seq + 1);
    const radius = minRadius + r * radiusStep;
    const startAngle = Math.PI * 0.96; // left ~173 deg
    const endAngle = Math.PI * 0.04;   // right ~7 deg

    for (let i = 0; i < cap; i++) {
      const t = cap === 1 ? 0.5 : i / (cap - 1);
      // Add slight aisle gaps at 1/3 and 2/3
      const angle = startAngle - t * (startAngle - endAngle);
      const coordX = Number((centerX + radius * Math.cos(angle)).toFixed(2));
      const coordY = Number((centerY - radius * Math.sin(angle)).toFixed(2));
      const angleDeg = Number(((angle * 180) / Math.PI).toFixed(2));

      let block = 'CENTER';
      if (t < 0.36) block = 'OPPOSITION';
      else if (t > 0.64) block = 'TREASURY';

      const seatNumber = `${housePrefix}-${String(seq).padStart(3, '0')}`;
      seats.push({
        seatNumber,
        seatLabel: `Row ${r + 1} · Seat ${i + 1}`,
        block,
        rowNumber: r + 1,
        seatInRow: i + 1,
        coordX,
        coordY,
        angleDeg,
      });
      seq++;
    }
  }
  return seats;
}

async function main() {
  console.log('Seeding MAKKALAVAI PostgreSQL database...');

  // 1. Roles & Users
  const adminRole = await prisma.role.upsert({
    where: { name: 'ADMIN' },
    update: {},
    create: { name: 'ADMIN', description: 'Full parliamentary platform administration & verification authority' },
  });
  const modRole = await prisma.role.upsert({
    where: { name: 'MODERATOR' },
    update: {},
    create: { name: 'MODERATOR', description: 'Speaker verification and AI translation reviewer' },
  });
  const citizenRole = await prisma.role.upsert({
    where: { name: 'CITIZEN' },
    update: {},
    create: { name: 'CITIZEN', description: 'Public citizen monitoring & archive access' },
  });

  const adminHash = await bcrypt.hash('Makkalavai@2026', 10);
  const modHash = await bcrypt.hash('Reviewer@2026', 10);
  const citizenHash = await bcrypt.hash('Citizen@2026', 10);

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@makkalavai.gov.in' },
    update: {},
    create: {
      email: 'admin@makkalavai.gov.in',
      passwordHash: adminHash,
      fullName: 'Parliamentary Platform Administrator',
      preferredLang: 'en',
      roleId: adminRole.id,
    },
  });

  await prisma.user.upsert({
    where: { email: 'reviewer@makkalavai.gov.in' },
    update: {},
    create: {
      email: 'reviewer@makkalavai.gov.in',
      passwordHash: modHash,
      fullName: 'Multilingual Transcript Reviewer',
      preferredLang: 'ta',
      roleId: modRole.id,
    },
  });

  await prisma.user.upsert({
    where: { email: 'citizen@makkalavai.gov.in' },
    update: {},
    create: {
      email: 'citizen@makkalavai.gov.in',
      passwordHash: citizenHash,
      fullName: 'Citizen Observer',
      preferredLang: 'hi',
      roleId: citizenRole.id,
    },
  });

  // 2. Houses
  const lokSabha = await prisma.parliamentHouse.upsert({
    where: { code: HouseCode.LOK_SABHA },
    update: {},
    create: {
      code: HouseCode.LOK_SABHA,
      name: 'Lok Sabha',
      nativeName: 'लोक सभा · மக்களவை (House of the People)',
      totalStrength: 543,
      chamberCapacity: 888,
      description: 'Lower House of the Parliament of India (18th Lok Sabha)',
    },
  });

  const rajyaSabha = await prisma.parliamentHouse.upsert({
    where: { code: HouseCode.RAJYA_SABHA },
    update: {},
    create: {
      code: HouseCode.RAJYA_SABHA,
      name: 'Rajya Sabha',
      nativeName: 'राज्य सभा · மாநிலங்களவை (Council of States)',
      totalStrength: 245,
      chamberCapacity: 384,
      description: 'Upper House of the Parliament of India (Council of States)',
    },
  });

  // 3. Create Illustrative Hemicycle Seats (543 LS, 245 RS) in batches for PGlite/Postgres parameter limits
  const existingLsSeats = await prisma.parliamentSeat.count({ where: { houseId: lokSabha.id } });
  if (existingLsSeats === 0) {
    const lsLayout = buildHemicycleSeats(543, 'LS', [28, 36, 44, 52, 60, 68, 76, 84, 95]);
    for (let i = 0; i < lsLayout.length; i += 50) {
      await prisma.parliamentSeat.createMany({
        data: lsLayout.slice(i, i + 50).map((s) => ({
          ...s,
          houseId: lokSabha.id,
          isVerified: false,
          notes: 'Illustrative hemicycle coordinate (not an official published seating chart)',
        })),
      });
    }
  }

  const existingRsSeats = await prisma.parliamentSeat.count({ where: { houseId: rajyaSabha.id } });
  if (existingRsSeats === 0) {
    const rsLayout = buildHemicycleSeats(245, 'RS', [20, 27, 33, 38, 42, 45, 40]);
    for (let i = 0; i < rsLayout.length; i += 50) {
      await prisma.parliamentSeat.createMany({
        data: rsLayout.slice(i, i + 50).map((s) => ({
          ...s,
          houseId: rajyaSabha.id,
          isVerified: false,
          notes: 'Illustrative hemicycle coordinate (not an official published seating chart)',
        })),
      });
    }
  }

  // Helper caches for parties and states
  const partyCache = new Map<string, string>();
  const stateCache = new Map<string, string>();

  async function ensureParty(shortName: string): Promise<{ id: string; colorHex: string; alliance: string }> {
    const clean = shortName.trim() || 'IND';
    const meta = PARTY_META[clean] ?? {
      fullName: clean,
      colorHex: '#64748B',
      alliance: 'OTHER',
    };
    const cached = partyCache.get(clean);
    if (cached) return { id: cached, colorHex: meta.colorHex, alliance: meta.alliance };
    const p = await prisma.politicalParty.upsert({
      where: { shortName: clean },
      update: {},
      create: {
        shortName: clean,
        fullName: meta.fullName,
        colorHex: meta.colorHex,
        alliance: meta.alliance,
      },
    });
    partyCache.set(clean, p.id);
    return { id: p.id, colorHex: p.colorHex, alliance: p.alliance };
  }

  async function ensureState(stateName: string): Promise<string> {
    const clean = stateName.trim();
    const cached = stateCache.get(clean);
    if (cached) return cached;
    const meta = STATE_REGION[clean] ?? { code: clean.slice(0, 3).toUpperCase(), region: 'India', ut: false };
    const s = await prisma.state.upsert({
      where: { name: clean },
      update: {},
      create: {
        name: clean,
        code: `${meta.code}-${hashStr(clean) % 99}`.slice(0, 8),
        region: meta.region,
        isUnionTerr: Boolean(meta.ut),
      },
    });
    stateCache.set(clean, s.id);
    return s.id;
  }

  // Load seats for assignment
  const lsSeatsAll = await prisma.parliamentSeat.findMany({
    where: { houseId: lokSabha.id },
    orderBy: [{ rowNumber: 'asc' }, { seatInRow: 'asc' }],
  });
  const rsSeatsAll = await prisma.parliamentSeat.findMany({
    where: { houseId: rajyaSabha.id },
    orderBy: [{ rowNumber: 'asc' }, { seatInRow: 'asc' }],
  });

  const lsBuckets = {
    TREASURY: lsSeatsAll.filter((s) => s.block === 'TREASURY'),
    OPPOSITION: lsSeatsAll.filter((s) => s.block === 'OPPOSITION'),
    CENTER: lsSeatsAll.filter((s) => s.block === 'CENTER'),
  };
  const rsBuckets = {
    TREASURY: rsSeatsAll.filter((s) => s.block === 'TREASURY'),
    OPPOSITION: rsSeatsAll.filter((s) => s.block === 'OPPOSITION'),
    CENTER: rsSeatsAll.filter((s) => s.block === 'CENTER'),
  };

  function popSeat(buckets: typeof lsBuckets, alliance: string) {
    if (alliance === 'NDA') return buckets.TREASURY.shift() ?? buckets.CENTER.shift() ?? buckets.OPPOSITION.shift();
    if (alliance === 'INDIA') return buckets.OPPOSITION.shift() ?? buckets.CENTER.shift() ?? buckets.TREASURY.shift();
    return buckets.CENTER.shift() ?? buckets.OPPOSITION.shift() ?? buckets.TREASURY.shift();
  }

  // 4. Seed 18th Lok Sabha MPs from verified CSV
  const lsCsvPath = path.resolve(__dirname, '../../database/lok_sabha_18th_mps.csv');
  const lsLines = fs.readFileSync(lsCsvPath, 'utf-8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
  let lsCount = 0;

  for (let i = 1; i < lsLines.length; i++) {
    const cols = parseCsvLine(lsLines[i]);
    if (cols.length < 6) continue;
    const [stateName, , seatName, reserved, mpNameRaw, partyShort] = cols;
    if (!mpNameRaw || mpNameRaw.toLowerCase() === 'vacant' || !partyShort) continue;

    const mpName = mpNameRaw.replace(/\s*\(by-election\)\s*/i, '').replace(/\s*\( Uncontested \)\s*/i, '').trim();
    const mpCode = `LS18-${String(i).padStart(3, '0')}`;
    const stateId = await ensureState(stateName);
    const party = await ensureParty(partyShort);

    const constituency = await prisma.constituency.upsert({
      where: { name_stateId_houseId: { name: seatName, stateId, houseId: lokSabha.id } },
      update: {},
      create: {
        name: seatName,
        reservedCategory: reserved || 'GEN',
        stateId,
        houseId: lokSabha.id,
      },
    });

    const existing = await prisma.mP.findUnique({ where: { mpCode } });
    if (!existing) {
      const mp = await prisma.mP.create({
        data: {
          mpCode,
          fullName: mpName,
          officialProfileUrl: 'https://sansad.in/ls/members',
          biography: `Elected Member of Parliament representing ${seatName} (${stateName}) in the 18th Lok Sabha from ${party.alliance === 'OTHER' ? partyShort : `${partyShort} (${party.alliance})`}.`,
          termLabel: '18th Lok Sabha (2024–Present)',
          isVerifiedData: true,
          houseId: lokSabha.id,
          partyId: party.id,
          stateId,
          constituencyId: constituency.id,
          avatar: {
            create: {
              style: 'EDITORIAL_CARTOON',
              svgConfigJson: generateAvatarConfig(mpName, party.colorHex, stateName),
            },
          },
        },
      });

      const seat = popSeat(lsBuckets, party.alliance);
      if (seat) {
        await prisma.parliamentSeat.update({
          where: { id: seat.id },
          data: { mpId: mp.id },
        });
      }
      lsCount++;
    }
  }

  // 5. Seed Rajya Sabha MPs from verified CSV
  const rsCsvPath = path.resolve(__dirname, '../../database/rajya_sabha_mps.csv');
  const rsLines = fs.readFileSync(rsCsvPath, 'utf-8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
  let rsCount = 0;

  for (let i = 1; i < rsLines.length; i++) {
    const cols = parseCsvLine(rsLines[i]);
    if (cols.length < 5) continue;
    const [stateName, constName, mpName, partyShort, reserved] = cols;
    const mpCode = `RS-${String(i).padStart(3, '0')}`;
    const stateId = await ensureState(stateName);
    const party = await ensureParty(partyShort);

    const constituency = await prisma.constituency.upsert({
      where: { name_stateId_houseId: { name: constName, stateId, houseId: rajyaSabha.id } },
      update: {},
      create: {
        name: constName,
        reservedCategory: reserved || 'GEN',
        stateId,
        houseId: rajyaSabha.id,
      },
    });

    const existing = await prisma.mP.findUnique({ where: { mpCode } });
    if (!existing) {
      const mp = await prisma.mP.create({
        data: {
          mpCode,
          fullName: mpName,
          officialProfileUrl: 'https://sansad.in/rs/members',
          biography: `Sitting Member of Parliament in the Rajya Sabha representing ${stateName} (${partyShort}).`,
          termLabel: 'Rajya Sabha (Current)',
          isVerifiedData: true,
          houseId: rajyaSabha.id,
          partyId: party.id,
          stateId,
          constituencyId: constituency.id,
          avatar: {
            create: {
              style: 'EDITORIAL_CARTOON',
              svgConfigJson: generateAvatarConfig(mpName, party.colorHex, stateName),
            },
          },
        },
      });

      const seat = popSeat(rsBuckets, party.alliance);
      if (seat) {
        await prisma.parliamentSeat.update({
          where: { id: seat.id },
          data: { mpId: mp.id },
        });
      }
      rsCount++;
    }
  }

  // 6. Sessions & Streams (explicitly DEMO / OFFLINE until authorized live stream configured)
  const lsSessionCount = await prisma.parliamentSession.count({ where: { houseId: lokSabha.id } });
  let lsSession = await prisma.parliamentSession.findFirst({ where: { houseId: lokSabha.id } });
  if (lsSessionCount === 0) {
    lsSession = await prisma.parliamentSession.create({
      data: {
        houseId: lokSabha.id,
        title: '18th Lok Sabha — Interactive Monitoring Session (Demo)',
        sessionNumber: 'Session-18-Demo',
        startDate: new Date(),
        status: SessionStatus.DEMO,
        isDemo: true,
      },
    });
    await prisma.liveStream.create({
      data: {
        houseId: lokSabha.id,
        sessionId: lsSession.id,
        title: 'Lok Sabha Sansad TV Feed (Development Demo Mode)',
        streamType: 'DEMO_STREAM',
        sourceProvider: 'Development Demo Stream (Sansad TV Placeholder)',
        status: StreamStatus.DEMO,
        isAuthorized: true,
        isDemo: true,
        lastHeartbeatAt: new Date(),
      },
    });
  }

  const rsSessionCount = await prisma.parliamentSession.count({ where: { houseId: rajyaSabha.id } });
  let rsSession = await prisma.parliamentSession.findFirst({ where: { houseId: rajyaSabha.id } });
  if (rsSessionCount === 0) {
    rsSession = await prisma.parliamentSession.create({
      data: {
        houseId: rajyaSabha.id,
        title: 'Rajya Sabha — Interactive Monitoring Session (Demo)',
        sessionNumber: 'RS-266-Demo',
        startDate: new Date(),
        status: SessionStatus.DEMO,
        isDemo: true,
      },
    });
    await prisma.liveStream.create({
      data: {
        houseId: rajyaSabha.id,
        sessionId: rsSession.id,
        title: 'Rajya Sabha Sansad TV Feed (Development Demo Mode)',
        streamType: 'DEMO_STREAM',
        sourceProvider: 'Development Demo Stream (Sansad TV Placeholder)',
        status: StreamStatus.DEMO,
        isAuthorized: true,
        isDemo: true,
        lastHeartbeatAt: new Date(),
      },
    });
  }

  // 7. Seed Demo Speeches, AI Transcripts, Multilingual Translations & Attendance for highlighted MPs
  const existingSpeeches = await prisma.speech.count();
  if (existingSpeeches === 0 && lsSession && rsSession) {
    const sampleNames = [
      'Kanimozhi Karunanidhi',
      'Rahul Gandhi',
      'Om Birla',
      'Shashi Tharoor',
      'Mahua Moitra',
      'Supriya Sule',
      'Nirmala Sitharaman',
      'Mallikarjun Kharge',
      'Tiruchi Siva',
    ];
    const mps = await prisma.mP.findMany({
      where: { fullName: { in: sampleNames } },
      include: { house: true },
    });

    const sampleScripts: Record<string, { lang: string; topic: string; text: string; ta: string; hi: string; te: string; bn: string }> = {
      'Kanimozhi Karunanidhi': {
        lang: 'ta',
        topic: 'Zero Hour — Coastal Infrastructure & Fisheries Welfare',
        text: 'மாண்புமிகு சபாநாயகர் அவர்களே, பூஜ்ஜிய நேரத்தில் தூத்துக்குடி மற்றும் தமிழ்நாடு கடலோர மீனவர்களின் வாழ்வாதாரம் மற்றும் துறைமுக உட்கட்டமைப்பு குறித்து அரசின் கவனத்திற்குக் கொண்டுவர விரும்புகிறேன்.',
        ta: 'மாண்புமிகு சபாநாயகர் அவர்களே, பூஜ்ஜிய நேரத்தில் தூத்துக்குடி மற்றும் தமிழ்நாடு கடலோர மீனவர்களின் வாழ்வாதாரம் மற்றும் துறைமுக உட்கட்டமைப்பு குறித்து அரசின் கவனத்திற்குக் கொண்டுவர விரும்புகிறேன்.',
        hi: 'माननीय अध्यक्ष महोदय, शून्य काल में मैं थूथुकुडी और तमिलनाडु के तटीय मछुआरों की आजीविका तथा बंदरगाह बुनियादी ढांचे की ओर सरकार का ध्यान आकर्षित करना चाहती हूँ।',
        te: 'గౌరవనీయ సభాపతి గారు, శూన్య సమయంలో తూత్తుకుడి మరియు తమిళనాడు తీరప్రాంత మత్స్యకారుల జీవనోపాధి మరియు ఓడరేవు మౌలిక సదుపాయాలపై ప్రభుత్వం దృష్టి సారించాలని కోరుతున్నాను.',
        bn: 'মাননীয় অধ্যক্ষ মহোদয়, শূন্য প্রহরে আমি থুথুকুড়ি ও তামিলনাড়ুর উপকূলীয় মৎস্যজীবীদের জীবিকা এবং বন্দর পরিকাঠামোর বিষয়ে সরকারের দৃষ্টি আকর্ষণ করতে চাই।',
      },
      'Rahul Gandhi': {
        lang: 'en',
        topic: 'Question Hour — Youth Employment & Federal Allocation',
        text: 'Honourable Speaker, during Question Hour in Lok Sabha, citizens across every state expect transparent reporting from the Consolidated Fund of India on skill development and youth employment.',
        ta: 'மாண்புமிகு சபாநாயகர் அவர்களே, மக்களவை கேள்வி நேரத்தில், இந்தியத் தொகுப்பு நிதியிலிருந்து திறன் மேம்பாடு மற்றும் இளைஞர் வேலைவாய்ப்பு குறித்த வெளிப்படையான அறிக்கையை குடிமக்கள் எதிர்பார்க்கின்றனர்.',
        hi: 'माननीय अध्यक्ष महोदय, लोक सभा में प्रश्न काल के दौरान, हर राज्य के नागरिक भारत की संचित निधि से कौशल विकास और युवा रोजगार पर पारदर्शी रिपोर्टिंग की अपेक्षा करते हैं।',
        te: 'గౌరవనీయ సభాపతి గారు, లోక్‌సభ ప్రశ్నోత్తరాల సమయంలో, నైపుణ్యాభివృద్ధి మరియు యువత ఉపాధిపై భారత సంఘటిత నిధి నుండి పారదర్శక నివేదికను పౌరులు ఆశిస్తున్నారు.',
        bn: 'মাননীয় অধ্যক্ষ মহোদয়, লোকসভায় প্রশ্নোত্তর পর্বে প্রতিটি রাজ্যের নাগরিক ভারতের সঞ্চিত তহবিল থেকে দক্ষতা উন্নয়ন ও যুব কর্মসংস্থানের স্বচ্ছ হিসাব প্রত্যাশা করেন।',
      },
      'Shashi Tharoor': {
        lang: 'en',
        topic: 'Constitutional Debate — Digital Public Infrastructure & Multilingual Access',
        text: 'Honourable Speaker, under the Constitution of India, parliamentary proceedings must remain accessible to every citizen regardless of the language spoken at home.',
        ta: 'மாண்புமிகு சபாநாயகர் அவர்களே, இந்திய அரசியலமைப்பின் கீழ், நாடாளுமன்ற நடவடிக்கைகள் ஒவ்வொரு குடிமகனுக்கும் அவரவர் தாய்மொழியில் எளிதில் சென்றடைய வேண்டும்.',
        hi: 'माननीय अध्यक्ष महोदय, भारत के संविधान के अंतर्गत, संसदीय कार्यवाही प्रत्येक नागरिक तक उनकी भाषा की परवाह किए बिना सुलभ होनी चाहिए।',
        te: 'గౌరవనీయ సభాపతి గారు, భారత రాజ్యాంగం ప్రకారం పార్లమెంటరీ కార్యకలాపాలు ప్రతి పౌరునికి వారి మాతృభాషలో అందుబాటులో ఉండాలి.',
        bn: 'মাননীয় অধ্যক্ষ মহোদয়, ভারতের সংবিধানের অধীনে সংসদীয় কার্যক্রম প্রতিটি নাগরিকের কাছে তাঁদের নিজস্ব ভাষায় সহজলভ্য হওয়া উচিত।',
      },
      'Mahua Moitra': {
        lang: 'bn',
        topic: 'Discussion on Banking Regulation & Rural Credit',
        text: 'মাননীয় অধ্যক্ষ মহোদয়, লোকসভায় গ্রামীণ ঋণ ব্যবস্থা এবং ক্ষুদ্র ব্যবসায়ীদের সুরক্ষার জন্য স্বচ্ছ নীতিমালা প্রণয়ন অত্যন্ত জরুরি।',
        ta: 'மாண்புமிகு சபாநாயகர் அவர்களே, மக்களவையில் கிராமப்புற கடன் வசதி மற்றும் சிறு வணிகர்களின் பாதுகாப்பிற்கான வெளிப்படையான கொள்கைகள் அவசியம்.',
        hi: 'माननीय अध्यक्ष महोदय, लोक सभा में ग्रामीण ऋण व्यवस्था और लघु व्यवसायियों की सुरक्षा के लिए पारदर्शी नीतियाँ अत्यंत आवश्यक हैं।',
        te: 'గౌరవనీయ సభాపతి గారు, లోక్‌సభలో గ్రామీణ రుణ వ్యవస్థ మరియు చిన్న వ్యాపారుల రక్షణ కోసం పారదర్శక విధానాలు అత్యవసరం.',
        bn: 'মাননীয় অধ্যক্ষ মহোদয়, লোকসভায় গ্রামীণ ঋণ ব্যবস্থা এবং ক্ষুদ্র ব্যবসায়ীদের সুরক্ষার জন্য স্বচ্ছ নীতিমালা প্রণয়ন অত্যন্ত জরুরি।',
      },
      'Nirmala Sitharaman': {
        lang: 'en',
        topic: 'Finance Bill — Fiscal Prudence & Capital Expenditure',
        text: 'Honourable Speaker, this Bill reinforces capital expenditure from the Consolidated Fund of India while maintaining fiscal discipline across states.',
        ta: 'மாண்புமிகு சபாநாயகர் அவர்களே, இந்த சட்ட முன்வடிவு மாநிலங்கள் முழுவதும் நிதி ஒழுங்கைப் பேணுவதோடு இந்தியத் தொகுப்பு நிதியிலிருந்து மூலதனச் செலவினத்தை வலுப்படுத்துகிறது.',
        hi: 'माननीय अध्यक्ष महोदय, यह विधेयक राज्यों में राजकोषीय अनुशासन बनाए रखते हुए भारत की संचित निधि से पूंजीगत व्यय को सुदृढ़ करता है।',
        te: 'గౌరవనీయ సభాపతి గారు, ఈ బిల్లు రాష్ట్రాలలో ఆర్థిక క్రమశిక్షణను కాపాడుతూ భారత సంఘటిత నిధి నుండి మూలధన వ్యయాన్ని బలోపేతం చేస్తుంది.',
        bn: 'মাননীয় অধ্যক্ষ মহোদয়, এই বিলটি রাজ্যগুলিতে আর্থিক শৃঙ্খলা বজায় রেখে ভারতের সঞ্চিত তহবিল থেকে মূলধনী ব্যয়কে শক্তিশালী করে।',
      },
      'Tiruchi Siva': {
        lang: 'ta',
        topic: 'Rajya Sabha Private Member Bill — Federalism & State Universities',
        text: 'மாண்புமிகு அவைத்தலைவர் அவர்களே, மாநிலங்களவையில் கூட்டாட்சித் தத்துவத்தையும் மாநிலப் பல்கலைக்கழகங்களின் தன்னாட்சியையும் பாதுகாப்பது இந்திய அரசியலமைப்பின் அடிப்படைக் கடமையாகும்.',
        ta: 'மாண்புமிகு அவைத்தலைவர் அவர்களே, மாநிலங்களவையில் கூட்டாட்சித் தத்துவத்தையும் மாநிலப் பல்கலைக்கழகங்களின் தன்னாட்சியையும் பாதுகாப்பது இந்திய அரசியலமைப்பின் அடிப்படைக் கடமையாகும்.',
        hi: 'माननीय सभापति महोदय, राज्य सभा में संघीय ढांचे और राज्य विश्वविद्यालयों की स्वायत्तता की रक्षा करना भारत के संविधान का मूल कर्तव्य है।',
        te: 'గౌరవనీయ సభాపతి గారు, రాజ్యసభలో సమాఖ్య స్ఫూర్తిని మరియు రాష్ట్ర విశ్వవిద్యాలయాల స్వయంప్రతిపత్తిని కాపాడటం భారత రాజ్యాంగ మౌలిక విధి.',
        bn: 'মাননীয় সভাপতি মহোদয়, রাজ্যসভায় যুক্তরাষ্ট্রীয় কাঠামো এবং রাজ্য বিশ্ববিদ্যালয়গুলির স্বায়ত্তশাসন রক্ষা করা ভারতের সংবিধানের মৌলিক কর্তব্য।',
      },
    };

    for (const mp of mps) {
      const sess = mp.house.code === HouseCode.LOK_SABHA ? lsSession : rsSession;
      const script = sampleScripts[mp.fullName] ?? {
        lang: 'en',
        topic: `Parliamentary Intervention — ${mp.house.name} Debate (Demo)`,
        text: `Honourable Speaker, I rise to place on record the developmental priorities of my constituency in ${mp.house.name}.`,
        ta: `மாண்புமிகு சபாநாயகர் அவர்களே, எனது தொகுதியின் வளர்ச்சித் தேவைகளை அவையின் கவனத்திற்குக் கொண்டுவருகிறேன்.`,
        hi: `माननीय अध्यक्ष महोदय, मैं अपने निर्वाचन क्षेत्र की विकास प्राथमिकताओं को सदन के समक्ष रखता हूँ।`,
        te: `గౌరవనీయ సభాపతి గారు, నా నియోజకవర్గ అభివృద్ధి ప్రాధాన్యతలను సభ దృష్టికి తీసుకువస్తున్నాను.`,
        bn: `মাননীয় অধ্যক্ষ মহোদয়, আমি আমার নির্বাচনী এলাকার উন্নয়নের অগ্রাধিকারগুলি সভার সামনে তুলে ধরছি।`,
      };

      const speech = await prisma.speech.create({
        data: {
          sessionId: sess.id,
          mpId: mp.id,
          isUnknownSpeaker: false,
          topic: script.topic,
          agendaItem: 'Demo Parliamentary Record',
          originalLanguage: script.lang,
          durationSeconds: 185,
          confidenceScore: 0.94,
          isAiGenerated: true,
          isDemo: true,
        },
      });

      const transcript = await prisma.transcript.create({
        data: {
          speechId: speech.id,
          sequenceIndex: 1,
          startTimeMs: 0,
          endTimeMs: 14500,
          languageCode: script.lang,
          text: script.text,
          confidence: 0.94,
          isAiGenerated: true,
          speakerLabel: mp.fullName,
        },
      });

      await prisma.translation.createMany({
        data: [
          {
            speechId: speech.id,
            transcriptId: transcript.id,
            targetLanguage: 'ta',
            translatedText: script.ta,
            confidence: 0.92,
            provider: 'MAKKALAVAI-Demo-Seed',
            reviewStatus: ReviewStatus.APPROVED,
          },
          {
            speechId: speech.id,
            transcriptId: transcript.id,
            targetLanguage: 'hi',
            translatedText: script.hi,
            confidence: 0.91,
            provider: 'MAKKALAVAI-Demo-Seed',
            reviewStatus: ReviewStatus.APPROVED,
          },
          {
            speechId: speech.id,
            transcriptId: transcript.id,
            targetLanguage: 'te',
            translatedText: script.te,
            confidence: 0.90,
            provider: 'MAKKALAVAI-Demo-Seed',
            reviewStatus: ReviewStatus.PENDING,
          },
          {
            speechId: speech.id,
            transcriptId: transcript.id,
            targetLanguage: 'bn',
            translatedText: script.bn,
            confidence: 0.90,
            provider: 'MAKKALAVAI-Demo-Seed',
            reviewStatus: ReviewStatus.PENDING,
          },
        ],
      });

      await prisma.speakerEvent.create({
        data: {
          sessionId: sess.id,
          mpId: mp.id,
          isUnknownSpeaker: false,
          diarizationLabel: 'SPEAKER_01',
          verificationStatus: VerificationStatus.VERIFIED,
          confidence: 0.94,
          reviewStatus: ReviewStatus.APPROVED,
          reviewedBy: adminUser.email,
          notes: 'Demo mode sample corroborated event',
        },
      });

      await prisma.mPAttendance.create({
        data: {
          mpId: mp.id,
          sessionId: sess.id,
          daysPresent: 18,
          totalDays: 20,
          attendancePct: 90.0,
          sourceNote: 'Illustrative demo attendance record',
        },
      });
    }

    await prisma.adminAuditLog.create({
      data: {
        userId: adminUser.id,
        action: 'SYSTEM_SEED_COMPLETED',
        entityType: 'DATABASE',
        detailsJson: JSON.stringify({ lokSabhaMPs: lsCount, rajyaSabhaMPs: rsCount }),
      },
    });
  }

  console.log(`Seed complete! Lok Sabha MPs: ${lsCount}, Rajya Sabha MPs: ${rsCount}`);
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
