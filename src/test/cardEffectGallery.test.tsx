import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EffectGallery from '@/components/cardEffects/EffectGallery';
import HolographicCard from '@/components/HolographicCard';
import { CardEffectLayers } from '@/components/cardEffects/CardEffectLayers';
import type { AnimalCard } from '@/data/mockData';
import '@/i18n';
import i18n from '@/i18n';
const mock = vi.hoisted(()=>({rpc:vi.fn(),invoke:vi.fn(),media:null as unknown}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({session:{user:{id:'owner'}}})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc:mock.rpc,functions:{invoke:mock.invoke},from:()=>({select:()=>({eq:()=>({maybeSingle:()=>Promise.resolve({data:mock.media,error:null}),then:(cb:(value:{data:unknown[];error:null})=>unknown)=>Promise.resolve({data:[],error:null}).then(cb)})})})}}));
vi.mock('@/lib/gyroscope',()=>({subscribeGyroPermission:()=>()=>{}}));
const card:AnimalCard={id:'photo',name:'Renard',scientificName:'Vulpes vulpes',image:'https://example.test/fox.jpg',rarity:'rare',category:'Mammifères',description:'',habitat:'',diet:'',conservation:'',funFact:'',discoveredAt:'',location:''};
const stock={id:'voucher',kind:'holographic',category:null,source:'premium',consumed_capture_id:null,effect_id:null,consumed_at:null};
function mount(winner=false){const close=vi.fn();render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><EffectGallery card={card} open current={{}} winner={winner} onClose={close}/></QueryClientProvider>);return close;}
beforeEach(()=>{i18n.changeLanguage('fr');mock.rpc.mockReset();mock.invoke.mockReset();mock.media=null;mock.rpc.mockImplementation((name:string)=>Promise.resolve({data:name==='my_card_effect_inventory'?[stock]:null,error:null}));});
describe('Card cosmetic gallery',()=>{
 it('previews freely and spends only after explicit confirmation',async()=>{
  mount();await screen.findByText('0 styles · 1 holographiques');
  fireEvent.click(screen.getByRole('button',{name:'Prisme'}));
  expect(mock.rpc).not.toHaveBeenCalledWith('apply_card_effect',expect.anything());
  fireEvent.click(screen.getByRole('button',{name:'Appliquer'}));
  await screen.findByRole('alertdialog',{name:'Appliquer Prisme ?'});
  fireEvent.click(screen.getByRole('button',{name:'Annuler'}));
  expect(mock.rpc).not.toHaveBeenCalledWith('apply_card_effect',expect.anything());
  fireEvent.click(screen.getByRole('button',{name:'Appliquer'}));
  fireEvent.click(await screen.findByRole('button',{name:'Utiliser 1 effet'}));
  await waitFor(()=>expect(mock.rpc).toHaveBeenCalledWith('apply_card_effect',{p_capture:'photo',p_category:'holographic',p_effect:'prism'}));
 });
 it('keeps W while replacing the winner foil and default shine',async()=>{
  const {container}=render(<HolographicCard rarity="rare" customHolo><CardEffectLayers effects={{holographic:'prism'}}/></HolographicCard>);
  expect(container.querySelector('.holo-shine')).toBeNull();
  expect(container.querySelector('.fx-foil--prism')).not.toBeNull();
  const close=mount(true);await screen.findByText('0 styles · 1 holographiques');
  expect(document.querySelector('.faunex-winner-holo')).not.toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Prisme'}));
  expect(document.querySelector('.faunex-winner-holo')).toBeNull();
  expect(document.querySelector('.collector-mark')).not.toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Fermer les effets'}));expect(close).toHaveBeenCalled();
 });
 it('does not let a style preview use a holographic voucher',async()=>{
  mount();await screen.findByText('0 styles · 1 holographiques');
  fireEvent.click(screen.getByRole('tab',{name:'Contours'}));
  fireEvent.click(screen.getByRole('button',{name:'Fil d’or'}));
  expect(screen.queryByRole('button',{name:'Appliquer'})).toBeNull();
  expect(mock.rpc).not.toHaveBeenCalledWith('apply_card_effect',expect.anything());
 });
 it('does not prepare AI depth during preview; starts only after application',async()=>{
  mock.invoke.mockResolvedValue({data:{status:'ready'},error:null});mount();await screen.findByText('0 styles · 1 holographiques');
  fireEvent.click(screen.getByRole('button',{name:'Relief naturel'}));expect(mock.invoke).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Appliquer'}));
  expect(await screen.findByText(/une copie de la photo est envoyée/)).toBeVisible();
  fireEvent.click(screen.getByRole('button',{name:'Utiliser 1 effet'}));
  await waitFor(()=>expect(mock.invoke).toHaveBeenCalledWith('prepare-card-depth',{body:{captureId:'photo'}}));
 });
});
