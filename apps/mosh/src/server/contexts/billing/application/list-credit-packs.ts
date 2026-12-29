import { WEB_CREDIT_PACKS, type WebCreditPack } from '../domain/models/credit-packs';
export const makeListCreditPacks = () => async (): Promise<readonly WebCreditPack[]> => WEB_CREDIT_PACKS;
