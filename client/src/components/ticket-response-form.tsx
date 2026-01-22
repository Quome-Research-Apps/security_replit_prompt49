import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Loader2, Send, Lock } from "lucide-react";

const responseFormSchema = z.object({
  content: z.string().min(5, "Response must be at least 5 characters"),
  isInternal: z.boolean().default(false),
});

export type ResponseFormValues = z.infer<typeof responseFormSchema>;

interface TicketResponseFormProps {
  onSubmit: (values: ResponseFormValues) => void;
  isSubmitting: boolean;
  showInternalOption?: boolean;
}

export function TicketResponseForm({ 
  onSubmit, 
  isSubmitting, 
  showInternalOption = false 
}: TicketResponseFormProps) {
  const form = useForm<ResponseFormValues>({
    resolver: zodResolver(responseFormSchema),
    defaultValues: {
      content: "",
      isInternal: false,
    },
  });

  const handleSubmit = (values: ResponseFormValues) => {
    onSubmit(values);
    form.reset();
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="content"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Your Response</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Type your response here..."
                  className="min-h-[120px] resize-y"
                  {...field}
                  data-testid="textarea-response"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex items-center justify-between gap-4">
          {showInternalOption && (
            <FormField
              control={form.control}
              name="isInternal"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center space-x-3 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      data-testid="checkbox-internal-note"
                    />
                  </FormControl>
                  <div className="space-y-0.5">
                    <FormLabel className="text-sm font-normal flex items-center gap-1.5">
                      <Lock className="w-3 h-3" />
                      Internal Note
                    </FormLabel>
                    <FormDescription className="text-xs">
                      Only visible to agents and supervisors
                    </FormDescription>
                  </div>
                </FormItem>
              )}
            />
          )}

          <Button 
            type="submit" 
            disabled={isSubmitting} 
            className="ml-auto"
            data-testid="button-send-response"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Send className="w-4 h-4 mr-2" />
            )}
            {isSubmitting ? "Sending..." : "Send Response"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
