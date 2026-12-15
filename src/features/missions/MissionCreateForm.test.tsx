import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { MissionCreateForm } from './MissionCreateForm'
import { createMission, transitionMission } from './missionService'

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('./missionService', () => ({ createMission: vi.fn(), transitionMission: vi.fn() }))
const client = {} as SupabaseClient
const id = '00000000-0000-0000-0000-000000000123'

function setup() {
  const onCreated = vi.fn(async () => {})
  const setBusy = vi.fn()
  render(<MissionCreateForm client={client} partnerUserId="partner" templates={[]} busy={false} setBusy={setBusy} onCreated={onCreated} />)
  fireEvent.change(screen.getByLabelText('missions.titleLabel'), { target: { value: 'A little promise' } })
  return { onCreated, setBusy }
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(createMission).mockResolvedValue(id)
  vi.mocked(transitionMission).mockResolvedValue(undefined)
})
afterEach(cleanup)

describe('quick mission creation', () => {
  it('creates a task and publishes it with the chosen reward', async () => {
    const { onCreated } = setup()
    fireEvent.click(screen.getByRole('button', { name: '10 LC' }))
    fireEvent.click(screen.getByRole('button', { name: 'missions.quick.send' }))
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(id, true))
    expect(createMission).toHaveBeenCalledWith(client, expect.objectContaining({ title: 'A little promise', assignedUserId: 'partner', baseReward: 10 }))
    expect(transitionMission).toHaveBeenCalledWith(client, id, 'publish')
  })
  it('keeps the deliberate draft option', async () => {
    const { onCreated } = setup()
    fireEvent.click(screen.getByRole('button', { name: 'missions.createDraft' }))
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(id, false))
    expect(transitionMission).not.toHaveBeenCalled()
  })
  it('recovers an existing draft when publishing fails instead of creating again', async () => {
    vi.mocked(transitionMission).mockRejectedValueOnce(new Error('network'))
    const { onCreated } = setup()
    fireEvent.click(screen.getByRole('button', { name: 'missions.quick.send' }))
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(id, false))
    expect(createMission).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('alert')).toHaveTextContent('missions.quick.publishUncertain')
  })
})
