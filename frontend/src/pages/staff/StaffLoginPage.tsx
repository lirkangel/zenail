import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { Field } from '../../components/Field'
import { Input } from '../../components/Input'
import { Page } from '../../components/Page'
import { useAuth } from '../../state/useAuth'
import { useT } from '../../state/useT'

type FormValues = { email: string; password: string }

export function StaffLoginPage() {
  const t = useT()
  const { login } = useAuth()
  const nav = useNavigate()
  const {
    register,
    handleSubmit,
    formState: { isSubmitting, errors },
    setError,
  } = useForm<FormValues>({ defaultValues: { email: '', password: '' } })

  return (
    <Page title={t('staff.login.title')} subtitle={t('staff.login.subtitle')}>
      <Button className="mb-3" type="button" variant="secondary" onClick={() => nav('/book/branch')}>
        {t('common.back')}
      </Button>
      <Card>
        <form
          className="space-y-3"
          onSubmit={handleSubmit(async (v) => {
            try {
              await login(v.email, v.password)
              nav('/staff', { replace: true })
            } catch {
              setError('password', { message: t('staff.login.invalid') })
            }
          })}
        >
          <Field label={t('staff.login.emailLabel')} error={errors.email ? t('staff.login.emailRequired') : null}>
            <Input type="text" autoComplete="email" {...register('email', { required: true })} />
          </Field>

          <Field label={t('staff.login.passwordLabel')} error={errors.password ? errors.password.message ?? t('staff.login.passwordRequired') : null}>
            <Input
              type="password"
              autoComplete="current-password"
              {...register('password', { required: true })}
            />
          </Field>

          <Button className="w-full" disabled={isSubmitting} type="submit">
            {isSubmitting ? t('staff.login.signingIn') : t('staff.login.signIn')}
          </Button>
        </form>
      </Card>
    </Page>
  )
}
