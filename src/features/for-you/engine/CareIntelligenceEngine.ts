import type {
  AuthorizedCareContext,
  RecommendationCandidate,
} from "../types";

/**
 * ============================================================================
 * Care Intelligence Engine (هسته هوش مراقبت و استمرار درمان)
 * ============================================================================
 *
 * Discovers real, authorized workflow needs and Next Best Actions with zero speculation.
 */
export class CareIntelligenceEngine {
  /**
   * Evaluates active clinical cases and generates Next Best Action candidates.
   */
  public static detectWorkflowActions(
    careContext?: AuthorizedCareContext | null,
    resumeCase?: {
      caseId?: string;
      specialty?: string;
      statusText?: string;
      doctorName?: string;
    } | null,
  ): RecommendationCandidate[] {
    const candidates: RecommendationCandidate[] = [];

    // 1. Direct Consultation Resume Case
    if (resumeCase?.caseId) {
      candidates.push({
        id: `workflow-resume-${resumeCase.caseId}`,
        category: "NEXT_BEST_ACTION",
        title: "ادامه درخواست مشاوره پزشکی",
        subtitle: resumeCase.specialty ? `تخصص: ${resumeCase.specialty}` : undefined,
        description: resumeCase.doctorName
          ? `گفت‌وگو با ${resumeCase.doctorName} در جریان است. برای ارسال پیام یا پاسخ کلیک کنید.`
          : "اطلاعات درخواست مشاوره شما در انتظار تکمیل یا ارسال به پزشک است.",
        badge: "اقدام باز",
        icon: "MessagesSquare",
        specialtyKey: "general",
        source: "workflow_state",
        reasonCode: "WORKFLOW_ACTIVE_CONSULTATION",
        reasonExplanation: "بر اساس وضعیت واقعی درخواست مشاوره فعال شما در پرونده",
        action: {
          type: "open_action",
          ctaLabel: "ادامه درخواست ←",
          route: "consultations",
          params: { caseId: resumeCase.caseId },
        },
      });
    }

    // 2. Active Authorized Care Workflows
    if (careContext?.activeWorkflows) {
      for (const wf of careContext.activeWorkflows) {
        if (wf.step === "payment_pending") {
          candidates.push({
            id: `workflow-pay-${wf.caseId}`,
            category: "NEXT_BEST_ACTION",
            title: "تکمیل پرداخت و نهایی‌سازی نوبت",
            subtitle: wf.specialty,
            description: "برای قطعی شدن زمان ویزیت پزشک، پرداخت صورت‌حساب را تکمیل کنید.",
            badge: "پرداخت در انتظار",
            icon: "CreditCard",
            source: "workflow_state",
            reasonCode: "WORKFLOW_PENDING_PAYMENT",
            reasonExplanation: "بر اساس فاکتور تأییدشده در انتظار پرداخت شما",
            action: {
              type: "open_action",
              ctaLabel: "مشاهده صورت‌حساب ←",
              route: "consultations",
              params: { caseId: wf.caseId },
            },
          });
        } else if (wf.step === "waiting_doctor") {
          candidates.push({
            id: `workflow-waiting-${wf.caseId}`,
            category: "CARE_CONTINUITY",
            title: "در انتظار پاسخ پزشک متخصص",
            subtitle: wf.doctorDisplayName || wf.specialty,
            description: "پزشک در حال بررسی پیام و مدارک پزشکی شماست.",
            badge: "در حال بررسی",
            icon: "Clock",
            source: "workflow_state",
            reasonCode: "WORKFLOW_IN_REVIEW",
            reasonExplanation: "بر اساس پرونده فعال شما در سامانه یارا",
            action: {
              type: "open_action",
              ctaLabel: "مشاهده وضعیت ←",
              route: "consultations",
              params: { caseId: wf.caseId },
            },
          });
        }
      }
    }

    // 3. Care Follow-up Reminders
    if (careContext?.followupReminders) {
      for (const reminder of careContext.followupReminders) {
        candidates.push({
          id: `care-reminder-${reminder.id}`,
          category: "CARE_CONTINUITY",
          title: reminder.title,
          subtitle: reminder.doctorName ? `پزشک معالج: ${reminder.doctorName}` : reminder.specialty,
          description: `موعد بررسی دوره‌ای یا ارسال آزمایش‌های جدید (${reminder.dueDays} روز دیگر).`,
          badge: "پیگیری درمان",
          icon: "CalendarCheck",
          source: "authorized_care",
          reasonCode: "CARE_SCHEDULED_FOLLOWUP",
          reasonExplanation: "بر اساس توصیه ثبت‌شده توسط پزشک در پرونده مراقبت شما",
          action: {
            type: "open_action",
            ctaLabel: "ثبت گزارش وضعیت ←",
            route: "consultations",
            params: { reminderId: reminder.id },
          },
        });
      }
    }

    // 4. Active Prescriptions & Refill Alerts
    if (careContext?.activePrescriptions) {
      for (const rx of careContext.activePrescriptions) {
        if (rx.needsRefill) {
          candidates.push({
            id: `rx-refill-${rx.id}`,
            category: "CARE_CONTINUITY",
            title: `یادآوری تمدید داروی ${rx.name}`,
            subtitle: rx.scheduleDescription,
            description: `موجودی داروی ${rx.name} رو به اتمام است. برای ثبت درخواست تمدید نسخه کلیک کنید.`,
            badge: "نیاز به تمدید",
            icon: "Pill",
            source: "authorized_care",
            reasonCode: "CARE_MEDICATION_REFILL",
            reasonExplanation: "بر اساس موجودی ثبت‌شده داروی فعال در پرونده شما",
            action: {
              type: "open_action",
              ctaLabel: "تمدید نسخه دارویی ←",
              route: "doctorLab",
              params: { prescriptionId: rx.id },
            },
          });
        }
      }
    }

    return candidates;
  }
}
