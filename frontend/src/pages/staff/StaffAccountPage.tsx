import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { apiFetch, type ApiError } from '../../api/client'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { Field } from '../../components/Field'
import { Input } from '../../components/Input'
import { Page } from '../../components/Page'
import { useAuth } from '../../state/useAuth'
import { useT } from '../../state/useT'

type FormValues = {
  full_name: string
  email: string
  phone: string
  password: string
}

export function StaffAccountPage() {
  const t = useT()
  const nav = useNavigate()
  const { me, token, refreshMe } = useAuth()
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
    setError,
  } = useForm<FormValues>({
    defaultValues: {
      full_name: me?.full_name ?? '',
      email: me?.email ?? '',
      phone: me?.phone ?? '',
      password: '',
    },
  })

  return (
    <Page title={t('staff.account.title')} subtitle={t('staff.account.subtitle')}>
      <Card>
        <form
          className="space-y-3"
          onSubmit={handleSubmit(async (values) => {
            try {
              await apiFetch('/api/me', {
                method: 'PATCH',
                token,
                body: JSON.stringify({
                  full_name: values.full_name.trim(),
                  // The server rejects reserved domains such as .local, so leave an unchanged address out.
                  ...(values.email.trim() !== me?.email ? { email: values.email.trim() } : {}),
                  phone: values.phone.trim() || null,
                  ...(values.password.trim() ? { password: values.password.trim() } : {}),
                }),
              })
              await refreshMe()
              nav('/staff', { replace: true })
            } catch (error) {
              const apiError = error as ApiError
              setError('email', { message: apiError.message || t('staff.account.saveError') })
            }
          })}
        >
          <Field label={t('common.name')}>
            <Input {...register('full_name', { required: true })} />
          </Field>
          <Field label={t('common.email')}>
            <Input type="email" {...register('email', { required: true })} />
          </Field>
          <Field label={t('common.phone')}>
            <Input {...register('phone')} />
          </Field>
          <Field label={t('staff.account.newPassword')}>
            <Input type="password" {...register('password')} placeholder={t('staff.account.passwordHint')} />
          </Field>
          <Button className="w-full" disabled={isSubmitting} type="submit">
            {isSubmitting ? t('common.saving') : t('staff.account.save')}
          </Button>
        </form>
      </Card>
    </Page>
  )
}
