import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@fe/components/ui/select";

export function CourseSelect({
    label,
    value,
    options,
    onChange,
}: {
    label: string;
    value: string;
    options: readonly (readonly string[])[];
    onChange: (value: string) => void;
}) {
    return (
        <Select
            value={value}
            onValueChange={onChange}
            items={options.map(([value, label]) => ({ value, label }))}
        >
            <SelectTrigger aria-label={label} className="course-select w-full">
                <SelectValue />
            </SelectTrigger>
            <SelectContent
                alignItemWithTrigger={false}
                className="course-select p-1"
            >
                {options.map(([optionValue, optionLabel]) => (
                    <SelectItem
                        key={optionValue}
                        value={optionValue}
                        className="px-3 py-2"
                    >
                        {optionLabel}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}
