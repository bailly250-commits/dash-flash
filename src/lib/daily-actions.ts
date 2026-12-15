export type DailyAction =
  | {
      type: "invoice";
      id: string;
      clientName: string;
      clientEmail: string | null;
      reference: string;
      amountCents: number;
      dueDate: string;
      daysOverdue: number;
      reason: string;
    }
  | {
      type: "quote";
      id: string;
      clientName: string;
      clientEmail: string | null;
      reference: string;
      amountCents: number;
      followUpDate: string;
      daysOverdue: number;
      reason: string;
    }
  | {
      type: "appointment";
      id: string;
      clientName: string;
      clientEmail: string | null;
      appointmentDate: string;
      appointmentTime: string;
      address: string | null;
      notes: string | null;
      reason: string;
    };

function actionPriority(action: DailyAction) {
  if (action.type === "invoice") return 0;
  if (action.type === "quote") return 1;
  return 2;
}

function actionDate(action: DailyAction) {
  if (action.type === "invoice") return action.dueDate;
  if (action.type === "quote") return action.followUpDate;
  return action.appointmentDate;
}

export function selectTopDailyActions(actions: DailyAction[]) {
  return [...actions]
    .sort((left, right) => {
      const priorityDifference = actionPriority(left) - actionPriority(right);
      if (priorityDifference !== 0) return priorityDifference;

      const dateDifference = actionDate(left).localeCompare(actionDate(right));
      if (dateDifference !== 0) return dateDifference;

      if (left.type === "appointment" && right.type === "appointment") {
        return left.appointmentTime.localeCompare(right.appointmentTime);
      }
      if (left.type !== "appointment" && right.type !== "appointment") {
        return right.amountCents - left.amountCents;
      }
      return 0;
    })
    .slice(0, 3);
}
