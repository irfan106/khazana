import type { CardArtSpec, CardTheme } from '@/design-system/tokens/cardThemes';

import { BANKS as BANK_LIST } from './banks';
import { type CatalogCard, CARD_CATALOG } from './cardCatalog';

/**
 * Card looks modelled on the real cards (colours and artwork recreated from the
 * issuers' published card images, Oct 2026) — never their logos, which are
 * trademarks. Three layers, tried in order:
 *  1. a product look for popular credit cards (matched to the card catalog),
 *  2. the bank's everyday debit card look,
 *  3. the bank's own colours.
 * Anything else falls back to the ten plain looks in `cardThemes`.
 */
export interface CardDesign extends CardTheme {
  bank: string;
  layer: 'product' | 'debit' | 'bank';
  /** Catalog ids this look belongs to (a product often has variants). */
  cardIds?: string[];
  /** Extra names people use, e.g. "dcb" for Diners Club Black. */
  aliases?: string[];
}

type Seed = Omit<CardDesign, 'shine' | 'layer' | 'foreground'> & {
  shine?: number;
  foreground?: string;
};

const art = (
  kind: CardArtSpec['kind'],
  colors: string[],
  extra: Partial<CardArtSpec> = {},
): CardArtSpec => ({ kind, colors, ...extra });

const WHITE = '#FFFFFF';
const INK = '#1C1C1E';

const product = (seed: Seed): CardDesign => ({
  shine: 0.4,
  foreground: WHITE,
  layer: 'product',
  cardIds: [seed.id],
  ...seed,
});

const PRODUCTS: CardDesign[] = [
  // HDFC Bank
  product({
    id: 'hdfc-millennia',
    bank: 'HDFC Bank',
    name: 'Millennia',
    colors: ['#0C3B7A', '#1557A8', '#1E6CC4'],
    art: [art('doodles', ['#FFFFFF'], { opacity: 0.12 })],
  }),
  product({
    id: 'hdfc-moneyback-plus',
    bank: 'HDFC Bank',
    name: 'MoneyBack+',
    colors: ['#1C9AD6', '#2BA9E1', '#45B7EA'],
    aliases: ['moneyback plus', 'moneyback'],
    art: [art('chevrons', ['#E8262B', '#1E3A8A'])],
  }),
  product({
    id: 'hdfc-regalia-gold',
    bank: 'HDFC Bank',
    name: 'Regalia Gold',
    colors: ['#0E0F12', '#16181C', '#1F2126'],
    foreground: '#F3E6D6',
    cardIds: ['hdfc-regalia-gold', 'hdfc-regalia'],
    art: [art('panel', ['#7A3E12', '#C26A2C', '#E39252'])],
  }),
  product({
    id: 'hdfc-infinia',
    bank: 'HDFC Bank',
    name: 'Infinia',
    colors: ['#060B1A', '#0B1B3D', '#14306B'],
    shine: 0.5,
    art: [art('facets', ['#1F4FA8', '#2A63C9'])],
  }),
  product({
    id: 'hdfc-diners-black',
    bank: 'HDFC Bank',
    name: 'Diners Club Black',
    colors: ['#050505', '#0E0E0E', '#1A1A1A'],
    foreground: '#E4E4E4',
    aliases: ['diners black', 'dcb', 'diners club black metal'],
    cardIds: ['hdfc-diners-black', 'hdfc-diners-privilege', 'hdfc-diners-rewardz'],
    art: [art('globe', ['#FFFFFF'], { opacity: 0.22 })],
  }),
  product({
    id: 'hdfc-swiggy-hdfc',
    bank: 'HDFC Bank',
    name: 'Swiggy',
    colors: ['#FF8A00', '#F0446B', '#7B3FC4'],
    cardIds: ['hdfc-swiggy-hdfc', 'hdfc-swiggy-ornge'],
    art: [art('flowlines', ['#FFFFFF'], { opacity: 0.25 })],
  }),
  product({
    id: 'hdfc-tata-neu-infinity',
    bank: 'HDFC Bank',
    name: 'Tata Neu Infinity',
    colors: ['#3A1670', '#4B1E8C', '#5B26A6'],
    cardIds: ['hdfc-tata-neu-infinity', 'sbi-tata-neu-infinity'],
    art: [art('letter', ['#7E4CD1'], { letter: 'N' })],
  }),
  product({
    id: 'hdfc-tata-neu-plus',
    bank: 'HDFC Bank',
    name: 'Tata Neu Plus',
    colors: ['#1DA1E8', '#4B5FD6', '#6A3FC2'],
    cardIds: ['hdfc-tata-neu-plus', 'sbi-tata-neu-plus'],
    art: [art('letter', ['#5A3FD0'], { letter: 'N', opacity: 0.8 })],
  }),
  product({
    id: 'hdfc-pixel-play',
    bank: 'HDFC Bank',
    name: 'Pixel Play',
    colors: ['#E8007E', '#F0158C', '#FF3FA4'],
    cardIds: ['hdfc-pixel-play', 'hdfc-pixel-go'],
    aliases: ['pixel'],
    art: [art('letter', ['#FFFFFF', 'outline'], { letter: 'P', opacity: 0.8 })],
  }),

  // SBI Card
  product({
    id: 'sbi-simplyclick',
    bank: 'State Bank of India',
    name: 'SimplyCLICK',
    colors: ['#8E3440', '#A84452', '#B9535F'],
    cardIds: ['sbi-simplyclick', 'sbi-simplyclick-advantage'],
    aliases: ['simply click'],
    art: [art('mandala', ['#6E2230'], { opacity: 0.6 })],
  }),
  product({
    id: 'sbi-simplysave',
    bank: 'State Bank of India',
    name: 'SimplySAVE',
    colors: ['#1F4FA8', '#2A62C0', '#3570D0'],
    cardIds: ['sbi-simplysave', 'sbi-simplysave-advantage'],
    aliases: ['simply save'],
    art: [art('swirl', ['#1A3F8A'], { opacity: 0.7 })],
  }),
  product({
    id: 'sbi-cashback',
    bank: 'State Bank of India',
    name: 'Cashback',
    colors: ['#4A2A9A', '#5A35B0', '#6A40C0'],
    art: [art('chevron', ['#F2D21B'])],
  }),
  product({
    id: 'sbi-bpcl-octane',
    bank: 'State Bank of India',
    name: 'BPCL Octane',
    colors: ['#050505', '#101010', '#1C1C1C'],
    cardIds: ['sbi-bpcl-octane', 'sbi-bpcl'],
    aliases: ['bpcl', 'octane'],
    art: [art('orb', ['#C98A2B', '#F5C04A'])],
  }),
  product({
    id: 'sbi-irctc-platinum',
    bank: 'State Bank of India',
    name: 'IRCTC',
    colors: ['#F28C28', '#F6B13C', '#6FBF4A'],
    cardIds: ['sbi-irctc-platinum', 'sbi-irctc-premier'],
    art: [art('flowlines', ['#FFFFFF'], { opacity: 0.25 })],
  }),
  product({
    id: 'sbi-prime',
    bank: 'State Bank of India',
    name: 'PRIME',
    colors: ['#050505', '#0C0C0C', '#151515'],
    cardIds: ['sbi-prime', 'sbi-prime-advantage', 'sbi-prime-business'],
    art: [
      art('spiro', ['#E53935', '#FB8C00', '#FDD835', '#43A047', '#1E88E5', '#8E24AA'], {
        opacity: 0.55,
      }),
    ],
  }),
  product({
    id: 'sbi-elite',
    bank: 'State Bank of India',
    name: 'ELITE',
    colors: ['#050505', '#0E0D0D', '#1A1717'],
    foreground: '#F1E3DA',
    cardIds: ['sbi-elite', 'sbi-elite-advantage', 'sbi-elite-business'],
    art: [art('mandala', ['#C9A38E'], { side: 'left', opacity: 0.55 })],
  }),

  // ICICI Bank
  product({
    id: 'icici-amazon-pay',
    bank: 'ICICI Bank',
    name: 'Amazon Pay',
    colors: ['#0B0B0B', '#141414', '#1E1E1E'],
    aliases: ['amazon'],
    art: [art('arc', ['#FF9900'], { opacity: 0.18 })],
  }),
  product({
    id: 'icici-coral',
    bank: 'ICICI Bank',
    name: 'Coral',
    colors: ['#0A0A0A', '#3A0F08', '#7A1E0E'],
    art: [art('planet', ['#C2400F', '#F06A3A'])],
  }),
  product({
    id: 'icici-rubyx',
    bank: 'ICICI Bank',
    name: 'Rubyx',
    colors: ['#6E0C24', '#9C1338', '#C21B47'],
    cardIds: ['icici-rubyx', 'icici-emirates-rubyx'],
    art: [art('sunburst', ['#FFFFFF'])],
  }),
  product({
    id: 'icici-sapphiro',
    bank: 'ICICI Bank',
    name: 'Sapphiro',
    colors: ['#05060E', '#0B1240', '#1A2A9E'],
    cardIds: ['icici-sapphiro', 'icici-emirates-sapphiro'],
    art: [art('gem', ['#1E35C8', '#3B5BFF', '#6C86FF'], { opacity: 0.85 })],
  }),
  product({
    id: 'icici-emeralde-private-metal',
    bank: 'ICICI Bank',
    name: 'Emeralde',
    colors: ['#020504', '#06120E', '#0C2019'],
    cardIds: ['icici-emeralde-private-metal', 'icici-emeralde', 'icici-emirates-emeralde'],
    aliases: ['emeralde private'],
    art: [art('gem', ['#0E7A5A', '#14A37A', '#4FD1A6'], { side: 'left', opacity: 0.9 })],
  }),
  product({
    id: 'icici-mmt',
    bank: 'ICICI Bank',
    name: 'MakeMyTrip',
    colors: ['#F59A2A', '#E26A1C', '#B4471A'],
    cardIds: ['icici-mmt', 'icici-mmt-platinum', 'icici-mmt-signature'],
    aliases: ['mmt', 'make my trip'],
    art: [art('hills', ['#5A2410', '#2A120A', '#FFD27A'])],
  }),
  product({
    id: 'icici-hpcl-coral',
    bank: 'ICICI Bank',
    name: 'HPCL Coral',
    colors: ['#A81C1C', '#C42828', '#D63A3A'],
    cardIds: ['icici-hpcl-coral', 'icici-hpcl-super-saver'],
    aliases: ['hpcl'],
    art: [art('silk', ['#E04A4A', '#B81E1E', '#E86060'], { opacity: 0.5 })],
  }),

  // Axis Bank
  product({
    id: 'axis-flipkart',
    bank: 'Axis Bank',
    name: 'Flipkart',
    colors: ['#050505', '#0B0B0D', '#121216'],
    cardIds: ['axis-flipkart', 'axis-flipkart-super-elite'],
    art: [art('ribbon', ['#2E7BEA', '#6A3FD0', '#C2185B'])],
  }),
  product({
    id: 'axis-ace',
    bank: 'Axis Bank',
    name: 'ACE',
    colors: ['#050505', '#0C0A0D', '#140F16'],
    art: [art('silk', ['#5A0F3A', '#A0155F', '#E0207A'])],
  }),
  product({
    id: 'axis-airtel',
    bank: 'Axis Bank',
    name: 'Airtel',
    colors: ['#050505', '#0E0A0B', '#1A0E10'],
    art: [art('floor', ['#C0142E'], { opacity: 0.6 })],
  }),
  product({
    id: 'axis-magnus',
    bank: 'Axis Bank',
    name: 'Magnus',
    colors: ['#050505', '#0D0B0C', '#161214'],
    cardIds: ['axis-magnus', 'axis-burgundy-private'],
    art: [art('feather', ['#C2186B', '#F06AA8'])],
  }),
  product({
    id: 'axis-atlas',
    bank: 'Axis Bank',
    name: 'Atlas',
    colors: ['#050505', '#0B0B0D', '#141418'],
    art: [art('globe', ['#FFFFFF', '#A0155F'], { opacity: 0.55 })],
  }),
  product({
    id: 'axis-my-zone',
    bank: 'Axis Bank',
    name: 'MY ZONE',
    colors: ['#0A0508', '#3A0A22', '#7A1240'],
    cardIds: ['axis-my-zone', 'axis-my-zone-easy'],
    aliases: ['myzone'],
    art: [art('orb', ['#8E1450', '#E0207A'])],
  }),
  product({
    id: 'axis-neo',
    bank: 'Axis Bank',
    name: 'NEO',
    colors: ['#3A0618', '#6A0E30', '#8A1440'],
    art: [art('rings', ['#E0207A'], { opacity: 0.45 })],
  }),
  product({
    id: 'axis-select',
    bank: 'Axis Bank',
    name: 'Select',
    colors: ['#200510', '#3A0A1E', '#5A1230'],
    art: [art('dial', ['#7A1A40', '#E8C07A', '#D6B25E'])],
  }),
  product({
    id: 'axis-indianoil-premium',
    bank: 'Axis Bank',
    name: 'IndianOil',
    colors: ['#050505', '#0E0E10', '#1A1A1E'],
    cardIds: ['axis-indianoil-premium', 'axis-indianoil'],
    art: [art('gauge', ['#FFFFFF', '#E5243B'])],
  }),

  // Kotak Mahindra Bank
  product({
    id: 'kotak-myntra-kaching',
    bank: 'Kotak Mahindra Bank',
    name: 'Myntra',
    colors: ['#F7A27A', '#F58A8A', '#F06C9B'],
    art: [art('letter', ['#FFE8D8'], { letter: 'M', opacity: 0.45 })],
  }),
  product({
    id: 'kotak-white',
    bank: 'Kotak Mahindra Bank',
    name: 'White',
    colors: ['#F4F4F4', '#FAFAFA', '#FFFFFF'],
    foreground: INK,
    cardIds: ['kotak-white', 'kotak-white-reserve'],
    edge: 'rgba(0,0,0,0.08)',
  }),
  product({
    id: 'kotak-cashback-plus',
    bank: 'Kotak Mahindra Bank',
    name: 'Cashback+',
    colors: ['#C8102E', '#E21F2E', '#F04848'],
    cardIds: ['kotak-cashback-plus', 'kotak-cashback-plus-prime'],
    aliases: ['cashback plus', 'cashback'],
    art: [art('infinity', ['#FF7070'])],
  }),
  product({
    id: 'kotak-pvr-inox',
    bank: 'Kotak Mahindra Bank',
    name: 'PVR',
    colors: ['#050505', '#141414', '#262626'],
    cardIds: ['kotak-pvr-inox', 'kotak-pvr-gold'],
    art: [art('smoke', ['#FFFFFF'])],
  }),

  // IDFC FIRST Bank
  product({
    id: 'idfc-first-millennia',
    bank: 'IDFC FIRST Bank',
    name: 'Millennia',
    colors: ['#1C5FA8', '#2A7AC8', '#3A8AD6'],
    art: [art('orb', ['#C8262E', '#E8454A'], { side: 'left', opacity: 0.75 })],
  }),
  product({
    id: 'idfc-first-classic',
    bank: 'IDFC FIRST Bank',
    name: 'Classic',
    colors: ['#9DBDE6', '#6E94CE', '#3E5E96'],
    art: [art('hills', ['#4A6EA8', '#1E3560'])],
  }),
  product({
    id: 'idfc-first-select',
    bank: 'IDFC FIRST Bank',
    name: 'Select',
    colors: ['#7A2F55', '#A8466A', '#D36A7A'],
    art: [art('hills', ['#8A3A5E', '#4A1A30', '#F7C6B0'])],
  }),
  product({
    id: 'idfc-first-wealth',
    bank: 'IDFC FIRST Bank',
    name: 'Wealth',
    colors: ['#0B1030', '#1A2A5A', '#123E5E'],
    cardIds: ['idfc-first-wealth', 'idfc-first-first-private'],
    art: [art('aurora', ['#3FE0A8', '#2A8AE0'])],
  }),
  product({
    id: 'idfc-first-wow',
    bank: 'IDFC FIRST Bank',
    name: 'WOW!',
    colors: ['#6E121C', '#86182A', '#9E222E'],
    cardIds: ['idfc-first-wow', 'idfc-first-wow-black'],
    aliases: ['wow'],
    art: [art('split', ['#D4D4D8', '#A8A8AE'])],
  }),

  // AU Small Finance Bank
  product({
    id: 'au-lit',
    bank: 'AU Small Finance Bank',
    name: 'LIT',
    colors: ['#F2F2F2', '#F8F8F8', '#FFFFFF'],
    foreground: INK,
    edge: 'rgba(0,0,0,0.08)',
    art: [art('doodles', ['#9A9A9A'], { opacity: 0.6 })],
  }),
  product({
    id: 'au-altura-plus',
    bank: 'AU Small Finance Bank',
    name: 'Altura+',
    colors: ['#1A2A8A', '#2236A8', '#2A44C2'],
    cardIds: ['au-altura-plus', 'au-altura'],
    aliases: ['altura plus', 'altura'],
    art: [art('tunnel', ['#5A78F0'], { opacity: 0.6 })],
  }),

  // American Express
  product({
    id: 'amex-mrcc',
    bank: 'American Express',
    name: 'Membership Rewards',
    colors: ['#B89A3C', '#D8BF64', '#EAD58A'],
    foreground: INK,
    aliases: ['mrcc'],
    art: [art('medallion', ['#7A6420'], { side: 'left' })],
  }),
  product({
    id: 'amex-platinum-travel',
    bank: 'American Express',
    name: 'Platinum Travel',
    colors: ['#B8BCC2', '#D6D9DD', '#E9EBEE'],
    foreground: INK,
    art: [art('medallion', ['#6A6E74'], { side: 'left' })],
  }),
  product({
    id: 'amex-gold',
    bank: 'American Express',
    name: 'Gold Charge',
    colors: ['#A88A3E', '#CDB061', '#E2CB82'],
    foreground: INK,
    shine: 0.55,
    aliases: ['gold'],
    art: [art('frame', ['#6E5A20']), art('medallion', ['#6E5A20'])],
  }),
  product({
    id: 'amex-platinum-charge',
    bank: 'American Express',
    name: 'Platinum',
    colors: ['#A9ADB3', '#CBCED2', '#E4E6E9'],
    foreground: INK,
    shine: 0.55,
    cardIds: ['amex-platinum-charge', 'amex-platinum-reserve'],
    art: [art('frame', ['#55595F']), art('medallion', ['#55595F'])],
  }),

  // IndusInd Bank
  product({
    id: 'indusind-legend',
    bank: 'IndusInd Bank',
    name: 'Legend',
    colors: ['#0E0E0E', '#1C1C1C', '#2C2C2C'],
    art: [art('brushed', ['#FFFFFF'], { opacity: 0.08 })],
  }),
  product({
    id: 'indusind-platinum',
    bank: 'IndusInd Bank',
    name: 'Platinum',
    colors: ['#050505', '#0E0E0E', '#1A1A1A'],
    art: [art('flowlines', ['#E8A23A', '#C77A1E'], { opacity: 0.55 })],
  }),

  // Others
  product({
    id: 'yes-prosperity-rewards',
    bank: 'Yes Bank',
    name: 'Prosperity',
    colors: ['#0E7C86', '#14A0A8', '#2CC3C4'],
    cardIds: [
      'yes-prosperity-rewards',
      'yes-prosperity-cashback',
      'yes-prosperity-cashback-plus',
      'yes-ace',
    ],
    aliases: ['ace', 'prosperity rewards'],
    art: [art('silk', ['#3AD8D8', '#0E8A94', '#6AE6E0'], { opacity: 0.55 })],
  }),
  product({
    id: 'rbl-shoprite',
    bank: 'RBL Bank',
    name: 'Platinum Delight',
    colors: ['#050505', '#101010', '#1C1C1C'],
    cardIds: ['rbl-shoprite', 'rbl-platinum-maxima-plus'],
    aliases: ['delight', 'shoprite'],
    art: [art('bubbles', ['#3A3A3A']), art('doodles', ['#C9A050'], { opacity: 0.25 })],
  }),
  product({
    id: 'hsbc-live-plus',
    bank: 'HSBC',
    name: 'Live+',
    colors: ['#C8283C', '#9A3A7A', '#3A5AB8'],
    aliases: ['live plus', 'live'],
    art: [art('crossbeams', ['#FFFFFF'], { opacity: 0.5 })],
  }),
  product({
    id: 'hsbc-visa-platinum',
    bank: 'HSBC',
    name: 'Platinum',
    colors: ['#2E6E6E', '#357C7A', '#3D8886'],
    cardIds: ['hsbc-visa-platinum', 'hsbc-rupay-platinum'],
    art: [art('brushed', ['#FFFFFF'], { opacity: 0.05 })],
  }),
  product({
    id: 'standard-chartered-digismart',
    bank: 'Standard Chartered',
    name: 'DigiSmart',
    colors: ['#F2F4F7', '#F8F9FB', '#FFFFFF'],
    foreground: INK,
    edge: 'rgba(0,0,0,0.08)',
    art: [art('pixelArrow', ['#1E6FD9', '#3A8BF0', '#0B4FB0'])],
  }),
  product({
    id: 'standard-chartered-super-value-titanium',
    bank: 'Standard Chartered',
    name: 'Super Value Titanium',
    colors: ['#4A5E7A', '#7A8DA6', '#A8B6C8'],
    aliases: ['super value'],
    art: [art('road', ['#2E3540', '#3E4652', '#E8ECF0'])],
  }),
  product({
    id: 'onecard-metal',
    bank: 'OneCard',
    name: 'OneCard Metal',
    colors: ['#141414', '#1E1E1E', '#2A2A2A'],
    aliases: ['onecard', 'one card'],
    art: [art('split', ['#1A1A1A', '#232323'], { side: 'right' })],
  }),
  product({
    id: 'bob-eterna',
    bank: 'Bank of Baroda',
    name: 'Eterna',
    colors: ['#0E2A3A', '#123548', '#183F55'],
    art: [
      art('dots', ['#9FB8C8'], { opacity: 0.5 }),
      art('ribbon', ['#1E7FE0', '#2A9AF0', '#1E6FC4'], { opacity: 0.8 }),
    ],
  }),
  product({
    id: 'bob-easy',
    bank: 'Bank of Baroda',
    name: 'Easy',
    colors: ['#1E5FC4', '#1A4FAE', '#14388A'],
    art: [art('stripes', ['#4A8AE8'])],
  }),
  product({
    id: 'federal-scapia',
    bank: 'Federal Bank',
    name: 'Scapia',
    colors: ['#F06A44', '#F27A50', '#F48A5E'],
    cardIds: ['federal-scapia', 'bob-scapia'],
    art: [art('clouds', ['#FFFFFF'], { opacity: 0.45 })],
  }),
];

/** Each bank's everyday debit card. */
const debit = (seed: Seed): CardDesign => ({
  shine: 0.4,
  foreground: WHITE,
  layer: 'debit',
  ...seed,
});

const DEBIT: CardDesign[] = [
  debit({
    id: 'debit-hdfc',
    bank: 'HDFC Bank',
    name: 'HDFC debit',
    colors: ['#0C3B7A', '#1557A8', '#1E6CC4'],
    art: [art('doodles', ['#FFFFFF'], { opacity: 0.1 })],
  }),
  debit({
    id: 'debit-sbi',
    bank: 'State Bank of India',
    name: 'SBI debit',
    colors: ['#16307A', '#22409A', '#2E62C0'],
    art: [art('swirl', ['#3E7AD8'], { opacity: 0.45 })],
  }),
  debit({
    id: 'debit-icici',
    bank: 'ICICI Bank',
    name: 'ICICI debit',
    colors: ['#0A0A0A', '#160606', '#200808'],
    art: [art('orb', ['#C2300E', '#F05A2A'], { side: 'left' })],
  }),
  debit({
    id: 'debit-axis',
    bank: 'Axis Bank',
    name: 'Axis debit',
    colors: ['#D6D6DA', '#E2E2E6', '#EDEDF0'],
    foreground: INK,
    art: [art('bubbles', ['#A0155F', '#7A0F48'], { opacity: 0.55 })],
  }),
  debit({
    id: 'debit-kotak',
    bank: 'Kotak Mahindra Bank',
    name: 'Kotak debit',
    colors: ['#C8102E', '#E21F2E', '#F04848'],
    art: [art('infinity', ['#FF8080'], { opacity: 0.7 })],
  }),
  debit({
    id: 'debit-indusind',
    bank: 'IndusInd Bank',
    name: 'IndusInd debit',
    colors: ['#050505', '#0E0E0E', '#1A1A1A'],
    art: [art('flowlines', ['#D9A441'], { opacity: 0.5 })],
  }),
  debit({
    id: 'debit-idfc',
    bank: 'IDFC FIRST Bank',
    name: 'IDFC FIRST debit',
    colors: ['#6E121C', '#86182A', '#9D1D27'],
    art: [art('arc', ['#FFFFFF'], { opacity: 0.12 })],
  }),
  debit({
    id: 'debit-yes',
    bank: 'Yes Bank',
    name: 'YES debit',
    colors: ['#001E8C', '#002EDC', '#2A5AF0'],
    art: [art('waves', ['#FFFFFF'], { opacity: 0.2 })],
  }),
  debit({
    id: 'debit-pnb',
    bank: 'Punjab National Bank',
    name: 'PNB debit',
    colors: ['#5A0F1E', '#8A1430', '#A2153A'],
    art: [art('arc', ['#F9B21B'], { opacity: 0.35 })],
  }),
  debit({
    id: 'debit-bob',
    bank: 'Bank of Baroda',
    name: 'Bank of Baroda debit',
    colors: ['#C2410C', '#F15A29', '#F78A55'],
    art: [art('rings', ['#FFFFFF'], { opacity: 0.25 })],
  }),
  debit({
    id: 'debit-canara',
    bank: 'Canara Bank',
    name: 'Canara debit',
    colors: ['#0B3A6E', '#1D5FA8', '#2E78C4'],
    art: [art('arc', ['#F5C518'], { opacity: 0.4 })],
  }),
  debit({
    id: 'debit-union',
    bank: 'Union Bank of India',
    name: 'Union Bank debit',
    colors: ['#0B2C66', '#1F4E9E', '#2E66BE'],
    art: [art('diagonal', ['#E31E24'], { opacity: 0.5 })],
  }),
  debit({
    id: 'debit-federal',
    bank: 'Federal Bank',
    name: 'Federal debit',
    colors: ['#003A70', '#004E96', '#1E6AB4'],
    art: [art('waves', ['#F2B705'], { opacity: 0.5 })],
  }),
  debit({
    id: 'debit-idbi',
    bank: 'IDBI Bank',
    name: 'IDBI debit',
    colors: ['#063A2E', '#00836C', '#22A388'],
    art: [art('arc', ['#F58220'], { opacity: 0.4 })],
  }),
  debit({
    id: 'debit-au',
    bank: 'AU Small Finance Bank',
    name: 'AU debit',
    colors: ['#3E1240', '#6E276C', '#8E3A8A'],
    art: [art('waves', ['#F37021'], { opacity: 0.55 })],
  }),
  debit({
    id: 'debit-boi',
    bank: 'Bank of India',
    name: 'Bank of India debit',
    colors: ['#0A2A6A', '#163E8E', '#2452AE'],
    art: [art('arc', ['#F47920'], { opacity: 0.4 })],
  }),
];

/** Each bank's own colours, for credit cards we don't have a product look for. */
const bank = (
  id: string,
  name: string,
  colors: [string, string, string],
  artSpec: CardArtSpec,
): CardDesign => ({
  id,
  bank: name,
  name,
  layer: 'bank',
  colors,
  foreground: WHITE,
  shine: 0.4,
  art: [artSpec],
});

const BANKS: CardDesign[] = [
  bank(
    'bank-hdfc',
    'HDFC Bank',
    ['#00264D', '#004C8F', '#1E6FC0'],
    art('arc', ['#ED232A'], { opacity: 0.3 }),
  ),
  bank(
    'bank-icici',
    'ICICI Bank',
    ['#5C1515', '#B02A30', '#F37E20'],
    art('waves', ['#FFFFFF'], { opacity: 0.18 }),
  ),
  bank(
    'bank-sbi',
    'State Bank of India',
    ['#16245C', '#2C5FA8', '#2E8BCB'],
    art('rings', ['#FFFFFF'], { opacity: 0.18 }),
  ),
  bank(
    'bank-axis',
    'Axis Bank',
    ['#4A0A1A', '#9E1C2F', '#C2475A'],
    art('diagonal', ['#FFFFFF'], { opacity: 0.14 }),
  ),
  bank(
    'bank-kotak',
    'Kotak Mahindra Bank',
    ['#06163A', '#003874', '#1D5BA8'],
    art('infinity', ['#EF3E42'], { opacity: 0.6 }),
  ),
  bank(
    'bank-idfc',
    'IDFC FIRST Bank',
    ['#4A0D12', '#9D1D27', '#C94A50'],
    art('waves', ['#FFFFFF'], { opacity: 0.18 }),
  ),
  bank(
    'bank-indusind',
    'IndusInd Bank',
    ['#4A1414', '#98272A', '#C8584A'],
    art('rings', ['#FFFFFF'], { opacity: 0.16 }),
  ),
  bank(
    'bank-yes',
    'Yes Bank',
    ['#001A7A', '#002EDC', '#2D6AF0'],
    art('diagonal', ['#E31837'], { opacity: 0.4 }),
  ),
  bank(
    'bank-au',
    'AU Small Finance Bank',
    ['#3A1450', '#6E276C', '#B0457E'],
    art('waves', ['#F37021'], { opacity: 0.5 }),
  ),
  bank(
    'bank-rbl',
    'RBL Bank',
    ['#121F4F', '#21409A', '#4A6CC4'],
    art('arc', ['#ED1C24'], { opacity: 0.35 }),
  ),
  bank(
    'bank-sc',
    'Standard Chartered',
    ['#06306A', '#0473EA', '#3D9BFF'],
    art('waves', ['#38D200'], { opacity: 0.5 }),
  ),
  bank(
    'bank-hsbc',
    'HSBC',
    ['#141414', '#2E2E2E', '#4A4A4A'],
    art('diagonal', ['#DB0011'], { opacity: 0.5 }),
  ),
  bank(
    'bank-amex',
    'American Express',
    ['#00405F', '#0077A6', '#2E9CCB'],
    art('grid', ['#FFFFFF'], { opacity: 0.12 }),
  ),
  bank(
    'bank-bob',
    'Bank of Baroda',
    ['#8A2E0A', '#F15A29', '#F9A26C'],
    art('rings', ['#FFFFFF'], { opacity: 0.2 }),
  ),
  bank(
    'bank-pnb',
    'Punjab National Bank',
    ['#4A0C1A', '#A2153A', '#C9475E'],
    art('waves', ['#F9B21B'], { opacity: 0.5 }),
  ),
  bank(
    'bank-canara',
    'Canara Bank',
    ['#0B3A6E', '#1D5FA8', '#4D8BD1'],
    art('arc', ['#F5C518'], { opacity: 0.4 }),
  ),
  bank(
    'bank-union',
    'Union Bank of India',
    ['#0B2C66', '#1F4E9E', '#4A76C2'],
    art('diagonal', ['#E31E24'], { opacity: 0.45 }),
  ),
  bank(
    'bank-federal',
    'Federal Bank',
    ['#0B2A6B', '#004E96', '#4A7BD0'],
    art('rings', ['#F2B705'], { opacity: 0.45 }),
  ),
  bank(
    'bank-idbi',
    'IDBI Bank',
    ['#063A2E', '#00836C', '#3FB49A'],
    art('waves', ['#F58220'], { opacity: 0.5 }),
  ),
  bank(
    'bank-boi',
    'Bank of India',
    ['#0A2A6A', '#163E8E', '#2452AE'],
    art('arc', ['#F47920'], { opacity: 0.4 }),
  ),
  bank(
    'bank-equitas',
    'Equitas Small Finance Bank',
    ['#00557A', '#00A0DF', '#4AC0EE'],
    art('waves', ['#FFFFFF'], { opacity: 0.2 }),
  ),
  bank(
    'bank-kvb',
    'Karur Vysya Bank',
    ['#0E3A1E', '#1E6A36', '#3E8A50'],
    art('rings', ['#F2C230'], { opacity: 0.4 }),
  ),
  bank(
    'bank-sib',
    'South Indian Bank',
    ['#5A0A0E', '#9E1A20', '#C24048'],
    art('waves', ['#FFFFFF'], { opacity: 0.18 }),
  ),
  bank(
    'bank-onecard',
    'OneCard',
    ['#141414', '#1E1E1E', '#2A2A2A'],
    art('diagonal', ['#FFFFFF'], { opacity: 0.08 }),
  ),
  bank(
    'bank-slice',
    'Slice',
    ['#3A1A6A', '#5A2A9E', '#7A42C8'],
    art('waves', ['#FFFFFF'], { opacity: 0.2 }),
  ),
];

export const ALL_CARD_DESIGNS = [...PRODUCTS, ...DEBIT, ...BANKS];
const ALL = ALL_CARD_DESIGNS;

/** Every card people can pick: the dataset plus designed cards it doesn't list yet. */
const catalogIds = new Set(CARD_CATALOG.map((card) => card.id));
export const ALL_CARDS: CatalogCard[] = [
  ...CARD_CATALOG,
  ...PRODUCTS.filter((design) => !catalogIds.has(design.id)).map((design) => ({
    id: design.id,
    bank: design.bank,
    name: design.name,
    network: null,
    tier: null,
  })),
];
const BY_ID = new Map(ALL.map((design) => [design.id, design]));
const BY_CARD = new Map(
  PRODUCTS.flatMap((design) => (design.cardIds ?? []).map((id) => [id, design] as const)),
);

const sameBank = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const words = (text: string) =>
  ` ${text
    .toLowerCase()
    .replace(/[^a-z0-9+]+/g, ' ')
    .trim()} `;

export const CARD_DESIGN_COUNT = {
  products: PRODUCTS.length,
  debit: DEBIT.length,
  banks: BANKS.length,
};

export function cardDesignById(id: string): CardDesign | undefined {
  return BY_ID.get(id);
}

/** The look for a catalog card, if we have one. */
export function designForCatalogCard(cardId: string): CardDesign | undefined {
  return BY_CARD.get(cardId);
}

export function bankDesignFor(bankName: string): CardDesign | undefined {
  return BANKS.find((design) => sameBank(design.bank, bankName));
}

export function debitDesignFor(bankName: string): CardDesign | undefined {
  return DEBIT.find((design) => sameBank(design.bank, bankName));
}

/** Catalog cards of a bank (or all banks when none is given). */
const cardsByBank = new Map<string, CatalogCard[]>();
export function catalogCardsFor(bankName: string): CatalogCard[] {
  const name = bankName.trim().toLowerCase();
  if (!name) return ALL_CARDS;
  let cards = cardsByBank.get(name);
  if (!cards) {
    cards = ALL_CARDS.filter((card) => sameBank(card.bank, name));
    cardsByBank.set(name, cards);
  }
  return cards;
}

/** Each card's searchable names (name + aliases) as padded words, worked out once. */
const needleCache = new Map<string, string[]>();
function needlesFor(card: CatalogCard): string[] {
  let needles = needleCache.get(card.id);
  if (!needles) {
    needles = [card.name, ...(designForCatalogCard(card.id)?.aliases ?? [])]
      .map(words)
      .filter((needle) => needle.trim().length > 0);
    needleCache.set(card.id, needles);
  }
  return needles;
}

/**
 * The catalog card named in some text (its name or an alias, as whole words),
 * preferring the longest match: "Regalia Gold" beats "Regalia".
 */
export function findCatalogCard(bankName: string, text: string): CatalogCard | null {
  const haystack = words(text);
  if (haystack.trim().length === 0) return null;
  let best = null as { card: CatalogCard; length: number } | null;
  for (const card of catalogCardsFor(bankName)) {
    for (const needle of needlesFor(card)) {
      if (!haystack.includes(needle)) continue;
      // Longest name wins; on a tie, the card a look is named after beats its variants.
      const better =
        needle.length > (best?.length ?? 0) ||
        (needle.length === best?.length && designForCatalogCard(card.id)?.id === card.id);
      if (better) best = { card, length: needle.length };
    }
  }
  return best?.card ?? null;
}

/**
 * The look that best matches a card: its product look, else (for debit cards)
 * the bank's debit look, else the bank's colours, else null.
 */
export function detectCardDesign(input: {
  issuer: string;
  nickname?: string;
  text?: string;
  kind?: string;
}): CardDesign | null {
  if (input.kind === 'debit') {
    return debitDesignFor(input.issuer) ?? bankDesignFor(input.issuer) ?? null;
  }
  const match = findCatalogCard(input.issuer, `${input.nickname ?? ''} ${input.text ?? ''}`);
  const productLook = match ? designForCatalogCard(match.id) : undefined;
  return productLook ?? bankDesignFor(input.issuer) ?? null;
}

const searchTokens = (query: string) => words(query).trim().split(' ').filter(Boolean);

/** Bank names to search: the known banks, then any the catalog adds. */
const BANK_NAMES = [
  ...new Set([...BANK_LIST.map((bank) => bank.name), ...ALL_CARDS.map((card) => card.bank)]),
];
const bankText = (bank: string) =>
  words([bank, ...(BANK_LIST.find((info) => sameBank(info.name, bank))?.aliases ?? [])].join(' '));

/** A few designed cards from different banks, for an empty search. */
function popularCards(limit: number): CatalogCard[] {
  const byBank = new Map<string, CardDesign[]>();
  for (const design of PRODUCTS)
    byBank.set(design.bank, [...(byBank.get(design.bank) ?? []), design]);
  const picks: CatalogCard[] = [];
  for (let round = 0; picks.length < limit; round++) {
    const designs = [...byBank.values()].map((list) => list[round]).filter((d) => d != null);
    if (designs.length === 0) break;
    for (const design of designs) {
      const card = ALL_CARDS.find((c) => c.id === design.id);
      if (card && picks.length < limit) picks.push(card);
    }
  }
  return picks;
}

/**
 * Credit cards matching what was typed ("hdfc mill", "amex gold"). Every word must
 * appear in the card's name, alias or bank; name matches rank above bank matches,
 * and cards with a look above those without. Empty text gives popular cards.
 */
export function searchCards(query: string, limit = 8): CatalogCard[] {
  const tokens = searchTokens(query);
  if (tokens.length === 0) return popularCards(limit);
  const scored = ALL_CARDS.flatMap((card) => {
    const look = designForCatalogCard(card.id);
    const name = words([card.name, ...(look?.aliases ?? [])].join(' '));
    const bank = bankText(card.bank);
    let score = look ? 0.5 : 0;
    for (const token of tokens) {
      if (name.includes(` ${token}`)) score += 3;
      else if (name.includes(token)) score += 2;
      else if (bank.includes(` ${token}`)) score += 1;
      else return [];
    }
    return [{ card, score }];
  });
  return scored
    .sort((a, b) => b.score - a.score || a.card.name.localeCompare(b.card.name))
    .slice(0, limit)
    .map(({ card }) => card);
}

/** Banks matching what was typed, by name or short name ("sbi"). Empty text gives the common ones. */
export function searchBanks(query: string, limit = 6): string[] {
  const tokens = searchTokens(query);
  if (tokens.length === 0) return BANK_NAMES.slice(0, limit);
  return BANK_NAMES.filter((bank) => {
    const text = bankText(bank);
    return tokens.every((token) => text.includes(` ${token}`));
  }).slice(0, limit);
}

/** Look id to start a card with, or null to keep the user's default look. */
export function suggestedLookId(input: {
  issuer: string;
  nickname?: string;
  text?: string;
  kind?: string;
}): string | null {
  return detectCardDesign(input)?.id ?? null;
}
