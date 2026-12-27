import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";

export function LearnMorePopover() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          size="lg"
          variant="outline"
          className="text-lg px-8 py-3 bg-transparent"
        >
          Learn More
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80">
        <div className="grid gap-4">
          <div className="space-y-2">
            <h4 className="font-medium leading-none">What is Whisprr?</h4>
            <p className="text-sm text-muted-foreground">
              Whisprr is a student prototype for peer support under a
              pseudonym. It is not a counselling or emergency service. Chats
              are not end-to-end encrypted.
            </p>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
