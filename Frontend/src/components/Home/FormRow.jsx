import React, { useEffect } from "react";
import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useSearchParams } from "react-router-dom";

const FormRow = ({
  disabled,
  form,
  name,
  label,
  placeholder,
  rules,
  description,
  type = "input",
}) => {
  const [searchParams, setSearchParams] = useSearchParams();

  const handleChange = (e) => {
    const { value } = e.target;
    // Don't add sensitive fields to URL parameters
    const sensitiveFields = ['password', 'sftp.password', 'email', 'sftp.username'];
    if (!sensitiveFields.includes(name)) {
      setSearchParams({
        ...Object.fromEntries(searchParams),
        [name]: value,
      });
    }
  };

  // Update form field when URL changes (only for non-sensitive form fields, not tab)
  useEffect(() => {
    const urlValue = searchParams.get(name);
    const sensitiveFields = ['password', 'sftp.password', 'email', 'sftp.username'];
    if (urlValue && !name.includes("tab") && !sensitiveFields.includes(name)) {
      form.setValue(name, urlValue);
    }
  }, [searchParams, name, form]);

  const inputClasses = "h-12 bg-gradient-to-r from-background to-muted/20 border-2 border-muted/30 hover:border-primary/40 focus:border-primary/60 transition-all duration-300 ease-in-out shadow-sm hover:shadow-md focus:shadow-lg focus:shadow-primary/20 rounded-xl px-4 text-base font-medium placeholder:text-muted-foreground/60 group-hover:bg-gradient-to-r group-hover:from-background group-hover:to-muted/30";
  const textareaClasses = "min-h-24 max-h-48 max-w-80 bg-gradient-to-r from-background to-muted/20 border-2 border-muted/30 hover:border-primary/40 focus:border-primary/60 transition-all duration-300 ease-in-out shadow-sm hover:shadow-md focus:shadow-lg focus:shadow-primary/20 rounded-xl px-4 py-3 text-base font-medium placeholder:text-muted-foreground/60 group-hover:bg-gradient-to-r group-hover:from-background group-hover:to-muted/30 resize-y overflow-y-auto overflow-x-hidden whitespace-pre-wrap break-words";

  return (
    <FormField
      control={form.control}
      name={name}
      rules={rules}
      render={({ field }) => (
        <FormItem className="group min-h-[90px]">
          <FormLabel className="text-base font-medium bg-gradient-to-r from-primary/80 to-primary/60 bg-clip-text text-transparent mb-2 block">
            {label}
          </FormLabel>
          <FormControl>
            <div className="relative">
              {type === "textarea" ? (
                <Textarea
                  disabled={disabled}
                  {...field}
                  placeholder={placeholder}
                  className={textareaClasses}
                  onChange={(e) => {
                    field.onChange(e);
                    handleChange(e);
                  }}
                />
              ) : (
                <Input
                  disabled={disabled}
                  {...field}
                  type={type === "password" ? "password" : "text"}
                  placeholder={placeholder}
                  className={inputClasses}
                  autoComplete={type === "password" ? "current-password" : undefined}
                  onChange={(e) => {
                    field.onChange(e);
                    handleChange(e);
                  }}
                />
              )}
              <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-primary/5 to-primary/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
            </div>
          </FormControl>
          {description && (
            <FormDescription className="text-sm text-muted-foreground/80 mt-2 italic">
              {description}
            </FormDescription>
          )}
          <FormMessage className="text-destructive font-medium mt-1" />
        </FormItem>
      )}
    />
  );
};

export default FormRow;
