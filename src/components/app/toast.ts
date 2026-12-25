import { toast as sonnerToast } from "sonner";
type ToastFn = ((message: string) => void) & { success: (message: string) => void; error: (message: string) => void };
export const toast: ToastFn = Object.assign((message: string) => sonnerToast.error(message), { success: sonnerToast.success, error: sonnerToast.error });