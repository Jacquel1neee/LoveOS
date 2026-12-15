import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MissionSubmission, MissionTask } from './missionService'
import { QuickMissionReview } from './QuickMissionReview'

vi.mock('react-i18next', () => ({ useTranslation: () => ({
  t: (key: string, options?: { count?: number }) => options?.count ? `${key} ${options.count}` : key,
}) }))
afterEach(cleanup)
const task = { rating_criteria: [{ key: 'quality', label: 'Quality', weight: 60 }, { key: 'effort', label: 'Effort', weight: 40 }] } as MissionTask
const submission = { notes: 'Done with care', explanation: null } as MissionSubmission

describe('home quick review', () => {
  it('requires an explicit rating and maps stars to existing score criteria', () => {
    const onReview = vi.fn()
    render(<QuickMissionReview task={task} submission={submission} busy={false} onReview={onReview} />)
    expect(screen.getByText('Done with care')).toBeInTheDocument()
    const submit = screen.getByRole('button', { name: 'missions.approve' })
    expect(submit).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'missions.quick.stars 4' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'missions.feedback' }), { target: { value: '  Thank you  ' } })
    fireEvent.click(submit)
    expect(onReview).toHaveBeenCalledTimes(1)
    expect(onReview).toHaveBeenCalledWith({ decision: 'approve', feedback: 'Thank you', scores: { quality: 80, effort: 80 }, bonus_awarded: 0 })
  })
  it('offers encouragement without preventing custom feedback', () => {
    const onReview = vi.fn()
    render(<QuickMissionReview task={task} submission={submission} busy={false} onReview={onReview} />)
    fireEvent.click(screen.getByRole('button', { name: '辛苦啦 ♡' }))
    expect(screen.getByRole('textbox', { name: 'missions.feedback' })).toHaveValue('辛苦啦 ♡')
    fireEvent.click(screen.getByRole('button', { name: 'missions.quick.stars 5' }))
    fireEvent.click(screen.getByRole('button', { name: 'missions.approve' }))
    expect(onReview).toHaveBeenCalledWith({ decision: 'approve', feedback: '辛苦啦 ♡', scores: { quality: 100, effort: 100 }, bonus_awarded: 0 })
  })
  it('disables rating controls while an operation is pending', () => {
    const onReview = vi.fn()
    render(<QuickMissionReview task={task} submission={submission} busy onReview={onReview} />)
    expect(screen.getByRole('button', { name: 'missions.quick.stars 5' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'missions.approve' })).toBeDisabled()
    expect(onReview).not.toHaveBeenCalled()
  })
})
