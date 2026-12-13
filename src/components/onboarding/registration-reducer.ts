import type { z } from "zod";
import type { companySchema } from "@/lib/validation/onboarding";

// Estado del registro por pasos: paso actual, datos de la empresa ya validados y resultado del envío
export type CompanyOutput = z.output<typeof companySchema>;

export type RegistrationState = {
    step: 0 | 1;
    companyValues: CompanyOutput | null;
    success: boolean;
    sending: boolean;
    requestError: string;
};

export type RegistrationAction =
    | { type: "nextStep"; values: CompanyOutput }
    | { type: "backToCompany" }
    | { type: "startSubmit" }
    | { type: "setSending"; sending: boolean }
    | { type: "succeed" }
    | { type: "fail"; message: string; backToCompany?: boolean }
    | { type: "clearSuccess" };

export const INITIAL_STATE: RegistrationState = {
    step: 0,
    companyValues: null,
    success: false,
    sending: false,
    requestError: "",
};

export function registrationReducer(
    state: RegistrationState,
    action: RegistrationAction,
): RegistrationState {
    switch (action.type) {
        case "nextStep":
        return { ...state, companyValues: action.values, step: 1 };
        case "backToCompany":
        return { ...state, step: 0, success: false };
        case "startSubmit":
        return { ...state, success: false, requestError: "" };
        case "setSending":
        return { ...state, sending: action.sending };
        case "succeed":
        return { ...state, success: true, sending: false };
        case "fail":
        return {
            ...state,
            sending: false,
            requestError: action.message,
            step: action.backToCompany ? 0 : state.step,
        };
        case "clearSuccess":
        return state.success ? { ...state, success: false } : state;
    }
}
