import { useEffect, useState } from "react";
import type { City, Country } from "@fe/api/location";
import { locationService } from "@/shared/service/location.service";

export function useProfileLocations(country: string) {
    const [countries, setCountries] = useState<Country[]>([]);
    const [cityResult, setCityResult] = useState<{ country: string; cities: City[] }>();

    useEffect(() => {
        let active = true;
        void locationService.getCountries().then((result) => {
            if (active) setCountries(result);
        }).catch(console.error);
        return () => { active = false; };
    }, []);

    useEffect(() => {
        if (!country) return;
        let active = true;
        void locationService.getCities(country).then((cities) => {
            if (active) setCityResult({ country, cities });
        }).catch(console.error);
        return () => { active = false; };
    }, [country]);

    return { countries, cities: cityResult?.country === country ? cityResult.cities : [] };
}
