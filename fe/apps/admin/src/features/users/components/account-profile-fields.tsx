import type { ReactNode } from "react";
import { Input } from "@fe/components/ui/input";
import { Separator } from "@fe/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@fe/components/ui/select";
import { type Gender, genderLabel } from "../constants/users.constants";
import { useProfileLocations } from "../hook/use-profile-locations";

interface ProfileFields {
    firstName: string;
    lastName: string;
    gender: Gender | "";
    phone: string;
    occupation: string;
    bio: string;
    address: string;
    city: string;
    country: string;
}

type ProfileFieldChange = {
    [K in keyof ProfileFields]: [key: K, value: ProfileFields[K]];
}[keyof ProfileFields];

interface Props {
    form: ProfileFields;
    setField: (...change: ProfileFieldChange) => void;
    idPrefix?: "user" | "student";
    occupationPlaceholder?: string;
    birthDate?: ReactNode;
    avatar?: ReactNode;
}

export function AccountProfileFields({
    form, setField, idPrefix = "user", occupationPlaceholder = "VD: Kỹ sư phần mềm", birthDate, avatar,
}: Props) {
    const { countries, cities } = useProfileLocations(form.country);
    return (
        <div className="space-y-4 grow-1">
            <div className="flex items-center gap-3">
                <h3 className="text-sm font-semibold text-foreground">Hồ sơ</h3>
                <Separator className="flex-1"/>
            </div>

            <div className="grid grid-cols-1 gap-3">
                <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                        <label className="text-sm font-medium" htmlFor={idPrefix + "-firstName"}>
                            Tên
                        </label>
                        <Input
                            id={idPrefix + "-firstName"}
                            value={form.firstName}
                            onChange={(e) => setField("firstName", e.target.value)}
                            placeholder="Tên"
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-sm font-medium" htmlFor={idPrefix + "-lastName"}>
                            Họ
                        </label>
                        <Input
                            id={idPrefix + "-lastName"}
                            value={form.lastName}
                            onChange={(e) => setField("lastName", e.target.value)}
                            placeholder="Họ"
                        />
                    </div>
                </div>

                <div className="space-y-1.5">
                    <label className="text-sm font-medium">Giới tính</label>
                    <Select
                        value={form.gender}
                        onValueChange={(val) => setField("gender", val as Gender)}
                    >
                        <SelectTrigger className="w-full">
                            <SelectValue placeholder="Chọn giới tính">
                                {form.gender ? genderLabel[form.gender] : "Chọn giới tính"}
                            </SelectValue>
                        </SelectTrigger>

                        <SelectContent>
                            {Object.entries(genderLabel).map(([val, label]) => (
                                <SelectItem key={val} value={val}>
                                    {label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                <div className="space-y-1.5">
                    <label className="text-sm font-medium" htmlFor={idPrefix + "-phone"}>
                        Số điện thoại
                    </label>
                    <Input
                        id={idPrefix + "-phone"}
                        value={form.phone}
                        onChange={(e) => setField("phone", e.target.value)}
                        placeholder="+84 900 000 000"
                    />
                </div>

                {birthDate}

                <div className="space-y-1.5">
                    <label className="text-sm font-medium" htmlFor={idPrefix + "-occupation"}>
                        Nghề nghiệp
                    </label>
                    <Input
                        id={idPrefix + "-occupation"}
                        value={form.occupation}
                        onChange={(e) => setField("occupation", e.target.value)}
                        placeholder={occupationPlaceholder}
                    />
                </div>

                <div className="space-y-1.5">
                    <label className="text-sm font-medium" htmlFor={idPrefix + "-bio"}>
                        Giới thiệu
                    </label>
                    <textarea
                        id={idPrefix + "-bio"}
                        value={form.bio}
                        onChange={(e) => setField("bio", e.target.value)}
                        placeholder="Giới thiệu ngắn..."
                        rows={3}
                        className="w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 resize-none dark:bg-input/30"
                    />
                </div>

                <div className="space-y-1.5">
                    <label className="text-sm font-medium" htmlFor={idPrefix + "-address"}>
                        Địa chỉ
                    </label>
                    <Input
                        id={idPrefix + "-address"}
                        value={form.address}
                        onChange={(e) => setField("address", e.target.value)}
                        placeholder="Địa chỉ"
                    />
                </div>

                <div className="grid grid-cols-2 gap-3">
                    {/* City */}
                    <div className="space-y-1.5">
                        <label className="text-sm font-medium">
                            Tỉnh/Thành phố
                        </label>

                        <Select
                            value={form.city}
                            onValueChange={(value) => setField("city", value ?? "")}
                            disabled={!form.country}
                        >
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Chọn tỉnh/thành phố"/>
                            </SelectTrigger>

                            <SelectContent>
                                {cities.map((city) => (
                                    <SelectItem
                                        key={city.id}
                                        value={city.name}
                                    >
                                        {city.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    {/* Country */}
                    <div className="space-y-1.5">
                        <label className="text-sm font-medium">
                            Quốc gia
                        </label>

                        <Select
                            value={form.country}
                            onValueChange={(value) => {
                                setField("country", value ?? "")
                                setField("city", "")
                            }}
                        >
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Chọn quốc gia"/>
                            </SelectTrigger>

                            <SelectContent>
                                {countries.map((country) => (
                                    <SelectItem
                                        key={country.id}
                                        value={country.code}
                                    >
                                        {country.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                {avatar}
            </div>
        </div>
    );
}
