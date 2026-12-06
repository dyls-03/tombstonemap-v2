"use client";

import { Combobox } from "@base-ui/react/combobox";
import { Check, ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { canonicalCountry, COUNTRY_NAMES, matchesCountry } from "@/lib/countries";

export default function CountryPicker({ defaultValue = "", disabled = false }: { defaultValue?: string; disabled?: boolean }) {
  const id = useId();
  const [country, setCountry] = useState<string | null>(() => canonicalCountry(defaultValue));
  const [query, setQuery] = useState(() => canonicalCountry(defaultValue) ?? "");

  return (
    <div>
      <label htmlFor={id} className="block text-sm text-white/80">Country</label>
      <Combobox.Root<string>
        items={COUNTRY_NAMES}
        value={country}
        inputValue={query}
        onValueChange={(value) => { setCountry(value); setQuery(value ?? ""); }}
        onInputValueChange={(value, details) => {
          setQuery(value);
          // Editing a selection must not leave its old name in the submitted data.
          if (details.reason === "input-change") setCountry(null);
        }}
        filter={matchesCountry}
        autoHighlight
        required
        disabled={disabled}
        autoComplete="off"
      >
        <div className="relative mt-2">
          <Combobox.Input
            id={id}
            type="search"
            // Chrome ignores "off" for inferred address fields. An unrecognised
            // autofill purpose suppresses its address suggestions for this search.
            autoComplete="spot-location-search"
            spellCheck={false}
            placeholder="Search or select a country"
            aria-describedby={`${id}-help`}
            className="block w-full rounded-xl border border-white/20 bg-black py-3 pl-4 pr-11 text-white outline-none placeholder:text-white/40 focus:border-cyan-300 disabled:opacity-60"
          />
          <Combobox.Trigger type="button" aria-label="Show countries" className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-white/60 hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-cyan-300 disabled:opacity-60">
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          </Combobox.Trigger>
        </div>
        <Combobox.Portal>
          <Combobox.Positioner sideOffset={6} align="start" className="z-[1500] w-[var(--anchor-width)] max-w-[calc(100vw-2rem)] outline-none">
            <Combobox.Popup className="overflow-hidden rounded-xl border border-white/20 bg-neutral-950 text-white shadow-2xl outline-none [color-scheme:dark]">
              <Combobox.Empty className="px-4 text-sm text-white/60 not-empty:py-3">No countries found. Try another name.</Combobox.Empty>
              <Combobox.List className="max-h-[min(18rem,var(--available-height))] overflow-y-auto overscroll-contain p-1 empty:p-0">
                {(name: string) => (
                  <Combobox.Item key={name} value={name} className="relative cursor-default rounded-lg py-2.5 pr-4 pl-9 text-sm text-white/80 outline-none select-none data-highlighted:bg-cyan-300/10 data-highlighted:text-cyan-100 data-selected:text-cyan-200">
                    <Combobox.ItemIndicator className="absolute left-3 top-1/2 -translate-y-1/2"><Check className="h-4 w-4" aria-hidden="true" /></Combobox.ItemIndicator>
                    {name}
                  </Combobox.Item>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
      {/* Submit only the selection through a real hidden input. Base UI's named
          validation input is a visually-hidden text field that browsers autofill. */}
      <input type="hidden" name="country" value={country ?? ""} disabled={disabled} />
      <p id={`${id}-help`} className="mt-2 text-xs text-white/50">Scroll the list or type to search, then choose a country.</p>
    </div>
  );
}
