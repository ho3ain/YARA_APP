# فهرست اولیه endpointهای mutation — استخراج ایستا

این فهرست صرفاً از decoratorهای کنترلر استخراج شده، نه تأیید امنیت، تراکنش، idempotency یا پوشش کامل. بررسی دستی routeهای dynamic و مجوز/transaction هنوز ناتمام است. «نامشخص» به معنای تأیید نشدن است.

| کنترلر | prefix | decorator mutation | وضعیت بررسی |
|---|---|---|---|
| `src/modules/activities/controllers/activityLog.controller.ts` | `'activities/logs'` | `@Post()` | transaction + actor key؛ تست HTTP واقعی محدود؛ outbox ندارد |
| `src/modules/activities/controllers/activityPlan.controller.ts` | `'activities/plans'` | `@Post()` | نامشخص / بررسی مستقل لازم |
| `src/modules/activities/controllers/activityPlan.controller.ts` | `'activities/plans'` | `@Patch(':id')` | نامشخص / بررسی مستقل لازم |
| `src/modules/auth/auth.controller.ts` | `'auth'` | `@Post('dev-login')` | نامشخص / بررسی مستقل لازم |
| `src/modules/auth/auth.controller.ts` | `'auth'` | `@Post('phone/request-otp')` | نامشخص / بررسی مستقل لازم |
| `src/modules/auth/auth.controller.ts` | `'auth'` | `@Post('phone/verify-otp')` | نامشخص / بررسی مستقل لازم |
| `src/modules/auth/auth.controller.ts` | `'auth'` | `@Post('register/patient')` | نامشخص / بررسی مستقل لازم |
| `src/modules/auth/auth.controller.ts` | `'auth'` | `@Post('register/pharmacist')` | نامشخص / بررسی مستقل لازم |
| `src/modules/auth/auth.controller.ts` | `'auth'` | `@Post('login')` | نامشخص / بررسی مستقل لازم |
| `src/modules/auth/auth.controller.ts` | `'auth'` | `@Post('refresh')` | نامشخص / بررسی مستقل لازم |
| `src/modules/auth/auth.controller.ts` | `'auth'` | `@Post('accept-terms')` | نامشخص / بررسی مستقل لازم |
| `src/modules/auth/auth.controller.ts` | `'auth'` | `@Patch('profile')` | نامشخص / بررسی مستقل لازم |
| `src/modules/auth/auth.controller.ts` | `'auth'` | `@Patch('onboarding-status')` | نامشخص / بررسی مستقل لازم |
| `src/modules/auth/auth.controller.ts` | `'auth'` | `@Post('logout')` | نامشخص / بررسی مستقل لازم |
| `src/modules/auth/controllers/user-device.controller.ts` | `'user/devices'` | `@Post()` | ownership unregister بررسی شده؛ retry/outbox کامل بررسی نشده |
| `src/modules/auth/controllers/user-device.controller.ts` | `'user/devices'` | `@Post('unregister')` | ownership unregister بررسی شده؛ retry/outbox کامل بررسی نشده |
| `src/modules/auth/controllers/user-settings.controller.ts` | `'auth/settings'` | `@Patch()` | نامشخص / بررسی مستقل لازم |
| `src/modules/measurement/controllers/measurementPlan.controller.ts` | `'measurement/plans'` | `@Post()` | نامشخص / بررسی مستقل لازم |
| `src/modules/measurement/controllers/measurementRecord.controller.ts` | `'measurement/records'` | `@Post()` | transaction + actor key؛ تست service/DB؛ outbox ندارد |
| `src/modules/medication/controllers/medicationCatalog.controller.ts` | `'medication/catalog'` | `@Post()` | نامشخص / بررسی مستقل لازم |
| `src/modules/medication/controllers/medicationCatalog.controller.ts` | `'medication/catalog'` | `@Patch(':medicationId')` | نامشخص / بررسی مستقل لازم |
| `src/modules/medication/controllers/medicationCatalog.controller.ts` | `'medication/catalog'` | `@Delete(':medicationId')` | نامشخص / بررسی مستقل لازم |
| `src/modules/medication/controllers/medicationIntake.controller.ts` | `'medication/my'` | `@Post('intake')` | نامشخص / بررسی مستقل لازم |
| `src/modules/medication/controllers/medicationInventory.controller.ts` | `'medication/my/inventory'` | `@Post()` | نامشخص / بررسی مستقل لازم |
| `src/modules/medication/controllers/medicationInventory.controller.ts` | `'medication/my/inventory'` | `@Patch(':patientMedicationId/settings')` | نامشخص / بررسی مستقل لازم |
| `src/modules/medication/controllers/medicationInventory.controller.ts` | `'medication/my/inventory'` | `@Post(':patientMedicationId/events')` | نامشخص / بررسی مستقل لازم |
| `src/modules/medication/controllers/medicationPlan.controller.ts` | `'medication/my/plans'` | `@Post('schedule-preview')` | نامشخص / بررسی مستقل لازم |
| `src/modules/medication/controllers/medicationPlan.controller.ts` | `'medication/my/plans'` | `@Post()` | نامشخص / بررسی مستقل لازم |
| `src/modules/medication/controllers/medicationPlan.controller.ts` | `'medication/my/plans'` | `@Patch(':planId')` | نامشخص / بررسی مستقل لازم |
| `src/modules/medication/controllers/medicationPlan.controller.ts` | `'medication/my/plans'` | `@Delete(':planId')` | نامشخص / بررسی مستقل لازم |
| `src/modules/medication/controllers/patientMedication.controller.ts` | `'medication/my'` | `@Post()` | نامشخص / بررسی مستقل لازم |
| `src/modules/medication/controllers/patientMedication.controller.ts` | `'medication/my'` | `@Patch(':patientMedicationId')` | نامشخص / بررسی مستقل لازم |
| `src/modules/medication/controllers/patientMedication.controller.ts` | `'medication/my'` | `@Delete(':patientMedicationId')` | نامشخص / بررسی مستقل لازم |
| `src/modules/medication/controllers/pharmacyMedication.controller.ts` | `'medication'` | `@Patch('pharmacy/inventory/:id')` | نامشخص / بررسی مستقل لازم |
| `src/modules/medication/controllers/refillRequest.controller.ts` | `'medication/my/refill-requests'` | `@Post()` | نامشخص / بررسی مستقل لازم |
| `src/modules/reminder-core/controllers/adminControl.controller.ts` | `'admin/reminders'` | `@Post(':id/trigger')` | نامشخص / بررسی مستقل لازم |
| `src/modules/reminder-core/controllers/adminControl.controller.ts` | `'admin/reminders'` | `@Put(':id/cancel')` | نامشخص / بررسی مستقل لازم |
| `src/modules/reminder-core/controllers/adminControl.controller.ts` | `'admin/reminders'` | `@Delete(':id')` | نامشخص / بررسی مستقل لازم |
| `src/modules/reminder-core/controllers/adminControl.controller.ts` | `'admin/reminders'` | `@Post('scheduler/run-now')` | نامشخص / بررسی مستقل لازم |
| `src/modules/reminder-core/controllers/reminder.controller.ts` | `'reminders'` | `@Patch('occurrences/:id')` | نامشخص / بررسی مستقل لازم |
| `src/modules/reminder-core/controllers/reminder.controller.ts` | `'reminders'` | `@Post()` | نامشخص / بررسی مستقل لازم |
| `src/modules/reminder-core/controllers/reminder.controller.ts` | `'reminders'` | `@Patch(':id')` | نامشخص / بررسی مستقل لازم |
| `src/modules/reminder-core/controllers/reminder.controller.ts` | `'reminders'` | `@Post(':id/pause')` | نامشخص / بررسی مستقل لازم |
| `src/modules/reminder-core/controllers/reminder.controller.ts` | `'reminders'` | `@Post(':id/resume')` | نامشخص / بررسی مستقل لازم |
| `src/modules/reminder-core/controllers/reminder.controller.ts` | `'reminders'` | `@Post(':id/cancel')` | نامشخص / بررسی مستقل لازم |
| `src/modules/reminder-core/controllers/reminder.controller.ts` | `'reminders'` | `@Post('occurrences/:id/complete')` | نامشخص / بررسی مستقل لازم |
| `src/modules/reminder-core/controllers/reminder.controller.ts` | `'reminders'` | `@Post('occurrences/:id/skip')` | نامشخص / بررسی مستقل لازم |
| `src/modules/reminder-core/controllers/reminder.controller.ts` | `'reminders'` | `@Post('occurrences/:id/miss')` | نامشخص / بررسی مستقل لازم |
| `src/modules/symptom/controllers/symptom.controller.ts` | `'symptoms'` | `@Post('plans')` | نامشخص / بررسی مستقل لازم |
| `src/modules/symptom/controllers/symptom.controller.ts` | `'symptoms'` | `@Patch('plans/:id')` | نامشخص / بررسی مستقل لازم |
| `src/modules/symptom/controllers/symptom.controller.ts` | `'symptoms'` | `@Patch('plans/:id/deactivate')` | نامشخص / بررسی مستقل لازم |
| `src/modules/symptom/controllers/symptomLog.controller.ts` | `'symptom-logs'` | `@Post()` | transaction + key؛ نیاز آزمون HTTP/DB |
