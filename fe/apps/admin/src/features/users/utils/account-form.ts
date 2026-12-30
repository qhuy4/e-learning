import { type Gender, type UserRole, UserStatus } from "../constants/users.constants";
import type { UserWriteInput } from "../types/user.type";
import type { ZodIssue } from "zod";

interface AccountWriteFields {
    name: string
    email: string
    password: string
    status: UserStatus
    role: UserRole
    block_reason: string
    firstName: string
    lastName: string
    gender: Gender | ""
    phone: string
    dateOfBirth: string
    occupation: string
    bio: string
    address: string
    city: string
    country: string
    avatarUrl: string
}

export function buildAccountWriteInput(form: AccountWriteFields): UserWriteInput {
    return {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password.trim() || undefined,
        status: form.status,
        role: form.role,
        block_reason:
            form.status === UserStatus.BLOCKED
                ? form.block_reason.trim()
                : "",
        profile: {
            avatarUrl: form.avatarUrl.trim() || null,
            gender: form.gender !== "" ? form.gender : null,
            firstName: form.firstName.trim() || null,
            lastName: form.lastName.trim() || null,
            phone: form.phone.trim() || null,
            dateOfBirth: form.dateOfBirth
                ? new Date(form.dateOfBirth)
                : null,
            address: form.address.trim() || null,
            country: form.country.trim() || null,
            city: form.city.trim() || null,
            occupation: form.occupation.trim() || null,
            bio: form.bio.trim() || null,
        },
    }
}

export function accountFieldErrors(issues: ZodIssue[]) {
    const errors: Record<string, string | undefined> = {};
    for (const issue of issues) {
        const field = String(issue.path[0]);
        if (!errors[field]) errors[field] = issue.message;
    }
    return errors;
}
