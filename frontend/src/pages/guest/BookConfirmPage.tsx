import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { apiFetch, type ApiError } from '../../api/client'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { Field } from '../../components/Field'
import { Input } from '../../components/Input'
import { LateFinishNotice } from '../../components/LateFinishNotice'
import { Page } from '../../components/Page'
import type { Appointment } from '../../api/types'
import { useT } from '../../state/useT'
import { saveLastBooking } from '../../state/booking'

type FormValues = { client_name: string; client_phone: string; client_email: string }

export function BookConfirmPage() {
  const t = useT()
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const [successRef, setSuccessRef] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const branchId = sp.get('branch')
  const masterId = sp.get('master')
  const procedureIds = sp.get('procedures') ?? sp.get('procedure')
  const startTime = sp.get('start_time')
  const acceptsLateFinish = sp.get('late') === '1'

  const {
    register,
    handleSubmit,
    formState: { isSubmitting, errors },
  } = useForm<FormValues>({ defaultValues: { client_name: '', client_phone: '', client_email: '' } })

  return (
    <Page title={t('guest.confirm.title')} subtitle={t('guest.confirm.subtitle')}>
      {!branchId || !masterId || !procedureIds || !startTime ? (
        <div className="text-sm text-rose-700">{t('guest.confirm.missing')}</div>
      ) : null}

      {acceptsLateFinish ? <LateFinishNotice>{t('guest.confirm.lateNotice')}</LateFinishNotice> : null}

      <Card>
        <form
          className="space-y-3"
          onSubmit={handleSubmit(async (v) => {
            if (!branchId || !masterId || !procedureIds || !startTime) return
            setSubmitError(null)
            try {
              const appt = await apiFetch<Appointment>('/api/appointments', {
                method: 'POST',
                body: JSON.stringify({
                  branch_id: Number(branchId),
                  master_id: Number(masterId),
                  procedure_ids: procedureIds.split(',').map((id) => Number(id)),
                  client_name: v.client_name,
                  client_phone: v.client_phone,
                  client_email: v.client_email.trim() === '' ? null : v.client_email.trim(),
                  start_time: startTime,
                  allow_late_finish: acceptsLateFinish,
                }),
              })
              saveLastBooking(appt)
              setSuccessRef(appt.booking_reference)
            } catch (error) {
              const apiError = error as ApiError
              setSubmitError(apiError.message || t('guest.confirm.submitError'))
            }
          })}
        >
          <Field label={t('common.name')} error={errors.client_name ? t('guest.confirm.nameRequired') : null}>
            <Input {...register('client_name', { required: true })} />
          </Field>
          <Field label={t('common.phone')} error={errors.client_phone ? t('guest.confirm.phoneRequired') : null}>
            <Input {...register('client_phone', { required: true })} />
          </Field>
          <Field
            label={
              <>
                {t('common.email')} <span className="font-normal opacity-60">({t('common.optional')})</span>
              </>
            }
            error={errors.client_email ? String(errors.client_email.message) : null}
          >
            <Input
              type="email"
              {...register('client_email', {
                validate: (val) =>
                  val === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val) || t('guest.confirm.emailInvalid'),
              })}
            />
          </Field>

          <Button className="w-full" disabled={isSubmitting} type="submit">
            {isSubmitting ? t('guest.confirm.booking') : t('guest.confirm.submit')}
          </Button>
        </form>
      </Card>

      {submitError ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-rose-950/25 px-4 backdrop-blur-[2px]">
          <Card className="w-full max-w-sm border-rose-200 bg-white">
            <div className="text-base font-semibold text-rose-950">{t('guest.confirm.errorTitle')}</div>
            <div className="mt-2 text-sm text-rose-900/75">{submitError}</div>
            <Button className="mt-4 w-full" type="button" variant="secondary" onClick={() => setSubmitError(null)}>
              {t('common.back')}
            </Button>
          </Card>
        </div>
      ) : null}

      {successRef ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/20 px-4 backdrop-blur-[2px]">
          <Card className="w-full max-w-sm border-emerald-200 bg-white">
            <div className="text-base font-semibold text-emerald-800">{t('guest.confirm.successTitle')}</div>
            <div className="mt-2 text-sm text-rose-900/75">
              {t('guest.confirm.successMessage')}
            </div>
            <div className="mt-2 text-xs font-medium tracking-[0.12em] text-rose-900/60">
              {successRef}
            </div>
            <Button
              className="mt-4 w-full"
              type="button"
              onClick={() => nav(`/book/success?ref=${encodeURIComponent(successRef)}`, { replace: true })}
            >
              {t('guest.confirm.viewBooking')}
            </Button>
          </Card>
        </div>
      ) : null}
    </Page>
  )
}
