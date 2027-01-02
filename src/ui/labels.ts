import type { Interactable } from '../world/furniture';
import type { IconName } from './icons';

/** What a button says: a word or two to read, a picture, and the whole story for a screen reader and the tooltip. */
export interface Offer { text: string; icon: IconName; full: string }
export const offer = (text: string, icon: IconName, full = text): Offer => ({ text, icon, full });

const LINK: Record<string, string> = { email: 'Email', github: 'GitHub', linkedin: 'LinkedIn', leetcode: 'LeetCode', twitter: 'X' };
const BY_ID: Record<string, Offer> = { portrait: offer('About me', 'person'), books: offer('My story', 'page', 'What drives me'), project0: offer('RAG Bot', 'code', 'Read about the RAG Chatbot'), project1: offer('Transformer', 'code', 'Read about the Transformer Hub'), hammock: offer('Lie down', 'seat', 'Lie in the hammock') };
const BY_KIND: Record<string, [string, IconName]> = { seat: ['Sit', 'seat'], tv: ['Watch', 'play'], lab: ['AI Lab', 'eye'], skills: ['Skills', 'code'], trophies: ['Trophies', 'trophy'], milestones: ['Career', 'flag'], arcade: ['Play', 'gamepad'], contact: ['Message', 'mail'], drink: ['Drink', 'bowl'] };
/** For everything that always does the same. */
export function plain(i: Interactable): Offer { if (BY_ID[i.id]) return BY_ID[i.id]; if (i.kind === 'link') return offer(LINK[i.ref!] ?? 'Open', i.ref === 'email' ? 'mail' : 'launch', i.label); const k = BY_KIND[i.kind]; return k ? offer(k[0], k[1], i.label) : offer(i.label, 'hand'); }
/** What he can do from the seat he is in. */
export const SEATED: Record<string, Offer> = { sofa: offer('Watch', 'play', 'Watch TV'), desk: offer('Projects', 'code', 'Explore projects'), gamer: offer('Play', 'gamepad', 'Play Neural Breaker'), bench: offer('Trophies', 'trophy', 'See the achievements'), garstool: offer('Message', 'mail', 'Leave a message'), stool1: offer('About me', 'person', 'Read about me'), stool2: offer('About me', 'person', 'Read about me'), cushion1: offer('AI Lab', 'eye', 'AI & Vision Lab'), cushion2: offer('AI Lab', 'eye', 'AI & Vision Lab'), bar1: offer('Drink', 'bowl', 'Drink a coconut'), bar2: offer('Drink', 'bowl', 'Drink a coconut') };
