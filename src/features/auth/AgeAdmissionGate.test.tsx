import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AgeAdmissionGate } from './AgeAdmissionGate'
const state=vi.hoisted(()=>({auth:vi.fn(),rpc:vi.fn(),signOut:vi.fn()}))
vi.mock('./AuthContext',()=>({useAuth:state.auth}))
vi.mock('react-i18next',()=>({useTranslation:()=>({i18n:{resolvedLanguage:'en'}})}))
function show(path='/connect'){
  const client=new QueryClient({defaultOptions:{queries:{retry:false}}})
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><AgeAdmissionGate><div>Private screen</div></AgeAdmissionGate></MemoryRouter></QueryClientProvider>)
}
beforeEach(()=>{
  vi.stubEnv('VITE_LOVEOS_AGE_GATE','true')
  vi.resetAllMocks()
  state.rpc.mockResolvedValue({data:false,error:null})
  state.signOut.mockResolvedValue({error:null})
  state.auth.mockReturnValue({client:{rpc:state.rpc,auth:{signOut:state.signOut}},loading:false,session:{user:{id:'a',email_confirmed_at:'2026-12-15'}}})
})
afterEach(()=>{cleanup();vi.unstubAllEnvs()})
describe('age admission',()=>{
  it('does not mount private content before explicit declaration',async()=>{
    show(); const box=await screen.findByRole('checkbox',{name:'I confirm that I am 18 or older'})
    expect(screen.queryByText('Private screen')).not.toBeInTheDocument()
    expect(screen.getByRole('button',{name:'Enter LoveOS'})).toBeDisabled()
    fireEvent.click(box)
    state.rpc.mockResolvedValueOnce({data:true,error:null}).mockResolvedValueOnce({data:true,error:null})
    fireEvent.click(screen.getByRole('button',{name:'Enter LoveOS'}))
    await waitFor(()=>expect(screen.getByText('Private screen')).toBeInTheDocument())
    expect(state.rpc).toHaveBeenCalledWith('loveos_confirm_age',{p_confirmed:true})
  })
  it('decline signs out without recording admission',async()=>{
    show(); await screen.findByRole('checkbox');fireEvent.click(screen.getByRole('button',{name:'Under 18 / do not confirm — sign out'}))
    await waitFor(()=>expect(state.signOut).toHaveBeenCalledWith({scope:'local'}))
    expect(state.rpc).not.toHaveBeenCalledWith('loveos_confirm_age',expect.anything())
    expect(screen.queryByText('Private screen')).not.toBeInTheDocument()
  })
  it('fails closed on API failure',async()=>{
    state.rpc.mockResolvedValue({data:null,error:{message:'offline'}});show()
    await screen.findByRole('alert')
    expect(screen.queryByText('Private screen')).not.toBeInTheDocument()
  })
})
