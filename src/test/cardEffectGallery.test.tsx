import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EffectGallery from '@/components/cardEffects/EffectGallery';
import HolographicCard from '@/components/HolographicCard';
import type { AnimalCard } from '@/data/mockData';
import '@/i18n';
import i18n from '@/i18n';
const mock = vi.hoisted(()=>({rpc:vi.fn(),invoke:vi.fn(),media:null as unknown,isPremium:false}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({session:{user:{id:'owner'}}})}));
vi.mock('@/hooks/useSubscription',()=>({useSubscription:()=>({isPremium:mock.isPremium,loading:false,subscription:null,refresh:vi.fn()})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc:mock.rpc,functions:{invoke:mock.invoke},from:()=>({select:()=>({eq:()=>({maybeSingle:()=>Promise.resolve({data:mock.media,error:null}),then:(cb:(value:{data:unknown[];error:null})=>unknown)=>Promise.resolve({data:[],error:null}).then(cb)})})})}}));
vi.mock('@/lib/gyroscope',()=>({subscribeGyroPermission:()=>()=>{}}));
const card:AnimalCard={id:'photo',name:'Renard',scientificName:'Vulpes vulpes',image:'https://example.test/fox.jpg',rarity:'rare',category:'Mammifères',description:'',habitat:'',diet:'',conservation:'',funFact:'',discoveredAt:'',location:''};
const stock={id:'voucher',kind:'holographic',category:null,source:'premium',consumed_capture_id:null,effect_id:null,consumed_at:null};
function mount(winner=false){const close=vi.fn();render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><EffectGallery card={card} open current={{}} winner={winner} onClose={close}/></QueryClientProvider>);return close;}
beforeEach(()=>{i18n.changeLanguage('fr');mock.isPremium=false;mock.rpc.mockReset();mock.invoke.mockReset();mock.media=null;mock.rpc.mockImplementation((name:string)=>Promise.resolve({data:name==='my_card_effect_inventory'?[stock]:null,error:null}));});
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
  const {container}=render(<HolographicCard rarity="rare" holoEffect="prism"><i/></HolographicCard>);
  expect(container.querySelector('.holo-wrap')).toHaveClass('holo-fx--prism');
  expect(container.querySelector('.holo-wrap')).not.toHaveClass('holo-rare');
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
  expect(screen.getByTestId('fx-preview-frame')).toHaveClass('holo-frame--rare');
  fireEvent.click(screen.getByRole('button',{name:'Torsade'}));
  expect(screen.getByTestId('fx-preview-frame')).toHaveClass('fx-frame--gold-thread');
  // Le contour ajoute un motif mais garde la couleur de la rareté.
  expect(screen.getByTestId('fx-preview-frame')).toHaveClass('holo-frame--rare');
  expect(screen.getByRole('button',{name:'À obtenir'})).toBeDisabled();
  expect(screen.queryByRole('button',{name:'Appliquer'})).toBeNull();
  expect(mock.rpc).not.toHaveBeenCalledWith('apply_card_effect',expect.anything());
 });
 it('plays the tapped appearance on the preview card, with no cutout, earn or replay controls',async()=>{
  mount();await screen.findByText('0 styles · 1 holographiques');
  expect(screen.queryByText('Relief naturel')).toBeNull();
  expect(screen.queryByRole('button',{name:/Obtenir des effets|Rejouer/})).toBeNull();
  fireEvent.click(screen.getByRole('tab',{name:'Apparition'}));
  fireEvent.click(screen.getByRole('button',{name:'Rebond doré'}));
  expect(document.querySelector('.fx-preview-card')).toHaveClass('fx-appear--golden-bounce');
  expect(document.querySelector('.fx-preview-card .fx-entry--golden-bounce')).not.toBeNull();
  expect(mock.invoke).not.toHaveBeenCalled();
 });
 it('unlocks every effect without confirmation for Premium subscribers even with zero vouchers',async()=>{
  mock.isPremium=true;
  mock.rpc.mockImplementation((name:string)=>Promise.resolve({data:name==='my_card_effect_inventory'?[]:null,error:null}));
  mount();
  await screen.findByText('Inclus avec Premium');
  fireEvent.click(screen.getByRole('tab',{name:'Contours'}));
  fireEvent.click(screen.getByRole('button',{name:'Torsade'}));
  fireEvent.click(screen.getByRole('button',{name:'Appliquer'}));
  expect(screen.queryByRole('alertdialog')).toBeNull();
  await waitFor(()=>expect(mock.rpc).toHaveBeenCalledWith('apply_card_effect',{p_capture:'photo',p_category:'contour',p_effect:'gold-thread'}));
 });
});
