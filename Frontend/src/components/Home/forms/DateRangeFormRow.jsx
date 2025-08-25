import React, { useEffect } from "react";
import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { useSearchParams } from "react-router-dom";
import TimeRangeSelector from "../ui/TimeRangeSelector";

const DateRangeFormRow = ({
  form,
  name,
  label,
  placeholder,
  rules,
  description,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();

  const handleChange = (value) => {
    setSearchParams((prev) => ({
      ...Object.fromEntries(prev),
      [name]: value,
    }));
  };

  // Update form field when URL changes (only for form fields, not tab)
  useEffect(() => {
    const urlValue = searchParams.get(name);
    if (urlValue && !name.includes("tab")) {
      form.setValue(name, urlValue);
    }
  }, [searchParams, name, form]);

  return (
    <FormField
      control={form.control}
      name={name}
      rules={rules}
      render={({ field }) => (
        <FormItem className="group">
          <FormLabel className="text-base font-medium bg-gradient-to-r from-primary/80 to-primary/60 bg-clip-text text-transparent mb-2 block">
            {label}
          </FormLabel>
          <FormControl>
            <div className="relative">
              <TimeRangeSelector
                value={field.value}
                onChange={(value) => {
                  field.onChange(value);
                  handleChange(value);
                }}
                placeholder={placeholder}
              />
              <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-primary/5 to-primary/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
            </div>
          </FormControl>
          {description && (
            <FormDescription className="text-sm text-muted-foreground/80 mt-2 italic">
              {description}
            </FormDescription>
          )}
          <FormMessage className="text-destructive font-medium" />
        </FormItem>
      )}
    />
  );
};

export default DateRangeFormRow;
