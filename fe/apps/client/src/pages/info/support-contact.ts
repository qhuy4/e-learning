export const supportEmail =
    import.meta.env.VITE_SUPPORT_EMAIL?.trim() || "support@piemind.ai";

export function supportMail(subject: string, body?: string) {
    const address =
        "mailto:" + supportEmail + "?subject=" + encodeURIComponent(subject);
    return body ? address + "&body=" + encodeURIComponent(body) : address;
}
