import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EffectGallery from '@/components/cardEffects/EffectGallery';
import HolographicCard from '@/components/HolographicCard';
import type { AnimalCard } from '@/data/mockData';
import '@/i18n';
import i18n from '@/i18n';
const mock = vi.hoisted(()=>({rpc:vi.fn(),invoke:vi.fn(),media:null as unknown,isPremium:false,navigate:vi.fn()}));
vi.mock('react-router-dom',async()=>{const actual=await vi.importActual<typeof import('react-router-dom')>('react-router-dom');return{...actual,useNavigate:()=>mock.navigate};});
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({session:{user:{id:'owner'}}})}));
vi.mock('@/hooks/useSubscription',()=>({useSubscription:()=>({isPremium:mock.isPremium,loading:false,subscription:null,refresh:vi.fn()})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc:mock.rpc,functions:{invoke:mock.invoke},from:()=>({select:()=>({eq:()=>({maybeSingle:()=>Promise.resolve({data:mock.media,error:null}),then:(cb:(value:{data:unknown[];error:null})=>unknown)=>Promise.resolve({data:[],error:null}).then(cb)})})})}}));
vi.mock('@/lib/gyroscope',()=>({subscribeGyroPermission:()=>()=>{}}));
const card:AnimalCard={id:'photo',name:'Renard',scientificName:'Vulpes vulpes',image:'https://example.test/fox.jpg',rarity:'rare',category:'Mammifères',description:'',habitat:'',diet:'',conservation:'',funFact:'',discoveredAt:'',location:''};
const stock={id:'voucher',kind:'holographic',category:null,source:'premium',consumed_capture_id:null,effect_id:null,consumed_at:null};
function mount(winner=false){const close=vi.fn();render(<MemoryRouter><QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><EffectGallery card={card} open current={{}} winner={winner} onClose={close}/></QueryClientProvider></MemoryRouter>);return close;}
beforeEach(()=>{i18n.changeLanguage('fr');mock.isPremium=false;mock.navigate.mockReset();mock.rpc.mockReset();mock.invoke.mockReset();mock.media=null;mock.rpc.mockImplementation((name:string)=>Promise.resolve({data:name==='my_card_effect_inventory'?[stock]:null,error:null}));});
describe('Card cosmetic gallery',()=>{
 it('shows separate category balances after spending a contour',async()=>{
  const appearance={...stock,id:'appearance',kind:'style',category:'appearance'};
  const contour={...stock,id:'contour',kind:'style',category:'contour'};
  let spent=false;
  mock.rpc.mockImplementation((name:string)=>{
   if(name==='apply_card_effect') spent=true;
   return Promise.resolve({data:name==='my_card_effect_inventory'?[appearance,{...contour,consumed_at:spent?'2026-12-30':null}]:null,error:null});
  });
  mount();await screen.findByRole('button',{name:'Prisme'});
  expect(screen.getByRole('tab',{name:/Apparition/})).toHaveTextContent('1');
  expect(screen.getByRole('tab',{name:/Contours/})).toHaveTextContent('1');
  fireEvent.click(screen.getByRole('tab',{name:/Contours/}));
  fireEvent.click(screen.getByRole('button',{name:'Torsade'}));
  fireEvent.click(screen.getByRole('button',{name:'Appliquer'}));
  await screen.findByText(/1 jeton Contour sera utilisé/);
  fireEvent.click(screen.getByRole('button',{name:'Utiliser 1 effet'}));
  await waitFor(()=>expect(screen.getByRole('tab',{name:'Contours'})).not.toHaveTextContent('1'));
  expect(screen.getByRole('tab',{name:/Apparition/})).toHaveTextContent('1');
 });
 it('previews freely and spends only after explicit confirmation',async()=>{
  mount();await screen.findByRole('button',{name:'Prisme'});
  expect(screen.getByRole('button',{name:'Inclus dans Premium'})).toBeInTheDocument();
  expect(screen.getByRole('tab',{name:/Holographique/})).toHaveTextContent('1');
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
  const close=mount(true);await screen.findByRole('button',{name:'Prisme'});
  expect(document.querySelector('.faunex-winner-holo')).not.toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Prisme'}));
  expect(document.querySelector('.faunex-winner-holo')).toBeNull();
  expect(document.querySelector('.collector-mark')).not.toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Fermer les effets'}));expect(close).toHaveBeenCalled();
 });
 it('does not let a style preview use a holographic voucher',async()=>{
  mount();await screen.findByRole('button',{name:'Prisme'});
  fireEvent.click(screen.getByRole('tab',{name:'Contours'}));
  expect(screen.getByTestId('fx-preview-frame')).toHaveClass('holo-frame--rare');
  fireEvent.click(screen.getByRole('button',{name:'Torsade'}));
  expect(screen.getByTestId('fx-preview-frame')).toHaveClass('fx-frame--gold-thread');
  // Le contour ajoute un motif mais garde la couleur de la rareté.
  expect(screen.getByTestId('fx-preview-frame')).toHaveClass('holo-frame--rare');
  const unlock = screen.getByRole('button',{name:'Débloquer avec Premium'});
  expect(unlock).toBeEnabled();
  expect(screen.queryByRole('button',{name:'Appliquer'})).toBeNull();
  expect(mock.rpc).not.toHaveBeenCalledWith('apply_card_effect',expect.anything());
  fireEvent.click(unlock);
  expect(mock.navigate).toHaveBeenCalledWith('/premium');
 });
 it('plays the tapped appearance on the preview card, with no cutout, earn or replay controls',async()=>{
  mount();await screen.findByRole('button',{name:'Prisme'});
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
