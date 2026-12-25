import { Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireRole, RequireStaff } from './state/auth.tsx'
import { GuestLayout } from './layouts/GuestLayout.tsx'
import { BookBranchPage } from './pages/guest/BookBranchPage.tsx'
import {
  loadBookConfirm,
  loadBookMaster,
  loadBookProcedure,
  loadBookSuccess,
  loadBookTime,
} from './pages/guest/bookingSteps.ts'
import { StaffHomeRedirect } from './pages/staff/StaffHomeRedirect.tsx'
import { lazyPage } from './lazyPage.ts'

const BookMasterPage = lazyPage(loadBookMaster)
const BookProcedurePage = lazyPage(loadBookProcedure)
const BookTimePage = lazyPage(loadBookTime)
const BookConfirmPage = lazyPage(loadBookConfirm)
const BookSuccessPage = lazyPage(loadBookSuccess)

const StaffLayout = lazyPage(() => import('./layouts/StaffLayout.tsx').then((m) => m.StaffLayout))
const StaffLoginPage = lazyPage(() =>
  import('./pages/staff/StaffLoginPage.tsx').then((m) => m.StaffLoginPage),
)
const StaffAccountPage = lazyPage(() =>
  import('./pages/staff/StaffAccountPage.tsx').then((m) => m.StaffAccountPage),
)
const CustomerCatalogPage = lazyPage(() =>
  import('./pages/staff/CustomerCatalogPage.tsx').then((m) => m.CustomerCatalogPage),
)
const CustomerDetailPage = lazyPage(() =>
  import('./pages/staff/CustomerDetailPage.tsx').then((m) => m.CustomerDetailPage),
)
const CustomerListPage = lazyPage(() =>
  import('./pages/staff/CustomerListPage.tsx').then((m) => m.CustomerListPage),
)
const MasterSchedulePage = lazyPage(() =>
  import('./pages/staff/master/MasterSchedulePage.tsx').then((m) => m.MasterSchedulePage),
)
const MasterAppointmentPage = lazyPage(() =>
  import('./pages/staff/master/MasterAppointmentPage.tsx').then((m) => m.MasterAppointmentPage),
)
const ManagerDashboardPage = lazyPage(() =>
  import('./pages/staff/manager/ManagerDashboardPage.tsx').then((m) => m.ManagerDashboardPage),
)
const ManagerAppointmentsPage = lazyPage(() =>
  import('./pages/staff/manager/ManagerAppointmentsPage.tsx').then((m) => m.ManagerAppointmentsPage),
)
const ManagerMastersPage = lazyPage(() =>
  import('./pages/staff/manager/ManagerMastersPage.tsx').then((m) => m.ManagerMastersPage),
)
const ManagerRequestsPage = lazyPage(() =>
  import('./pages/staff/manager/ManagerRequestsPage.tsx').then((m) => m.ManagerRequestsPage),
)
const ManagerRevenuePage = lazyPage(() =>
  import('./pages/staff/manager/ManagerRevenuePage.tsx').then((m) => m.ManagerRevenuePage),
)
const AdminBranchesPage = lazyPage(() =>
  import('./pages/staff/admin/AdminBranchesPage.tsx').then((m) => m.AdminBranchesPage),
)
const AdminProceduresPage = lazyPage(() =>
  import('./pages/staff/admin/AdminProceduresPage.tsx').then((m) => m.AdminProceduresPage),
)
const AdminStaffPage = lazyPage(() =>
  import('./pages/staff/admin/AdminStaffPage.tsx').then((m) => m.AdminStaffPage),
)
const AdminRevenuePage = lazyPage(() =>
  import('./pages/staff/admin/AdminRevenuePage.tsx').then((m) => m.AdminRevenuePage),
)

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/book/branch" replace />} />

      <Route element={<GuestLayout />}>
        <Route path="/book/branch" element={<BookBranchPage />} />
        <Route path="/book/master" element={<BookMasterPage />} />
        <Route path="/book/procedure" element={<BookProcedurePage />} />
        <Route path="/book/time" element={<BookTimePage />} />
        <Route path="/book/confirm" element={<BookConfirmPage />} />
        <Route path="/book/success" element={<BookSuccessPage />} />
      </Route>

      <Route
        path="/staff/login"
        element={
          <Suspense fallback={null}>
            <StaffLoginPage />
          </Suspense>
        }
      />
      <Route
        element={
          <RequireStaff>
            <Suspense fallback={null}>
              <StaffLayout />
            </Suspense>
          </RequireStaff>
        }
      >
        <Route path="/staff" element={<StaffHomeRedirect />} />
        <Route path="/staff/account" element={<StaffAccountPage />} />

        <Route element={<RequireRole roles={['master', 'admin']} />}>
          <Route path="/staff/schedule" element={<MasterSchedulePage />} />
          <Route path="/staff/appointments/:id" element={<MasterAppointmentPage />} />
        </Route>

        <Route element={<RequireRole roles={['manager', 'admin']} />}>
          <Route path="/staff/dashboard" element={<ManagerDashboardPage />} />
          <Route path="/staff/appointments" element={<ManagerAppointmentsPage />} />
          <Route path="/staff/customers" element={<CustomerListPage />} />
          <Route path="/staff/customers/:id" element={<CustomerDetailPage />} />
          <Route path="/staff/customer-catalog" element={<CustomerCatalogPage />} />
          <Route path="/staff/masters" element={<ManagerMastersPage />} />
          <Route path="/staff/requests" element={<ManagerRequestsPage />} />
          <Route path="/staff/revenue" element={<ManagerRevenuePage />} />
        </Route>

        <Route element={<RequireRole roles={['admin']} />}>
          <Route path="/staff/admin/branches" element={<AdminBranchesPage />} />
          <Route path="/staff/admin/customers" element={<CustomerListPage />} />
          <Route path="/staff/admin/customer-catalog" element={<CustomerCatalogPage />} />
          <Route path="/staff/admin/staff" element={<AdminStaffPage />} />
          <Route path="/staff/admin/procedures" element={<AdminProceduresPage />} />
          <Route path="/staff/admin/revenue" element={<AdminRevenuePage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/book/branch" replace />} />
    </Routes>
  )
}

export default App
