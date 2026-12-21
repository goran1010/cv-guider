import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "../sharedComponents/Button.tsx";

interface MoveButtonsProps {
  // what's moved, for "Move ... up"
  name: string;
  index: number;
  count: number;
  onMove: (to: number) => void;
}

export function MoveButtons({ name, index, count, onMove }: MoveButtonsProps) {
  return (
    <>
      <Button
        variant="quiet"
        aria-label={`Move ${name} up`}
        disabled={index === 0}
        onClick={() => {
          onMove(index - 1);
        }}
      >
        <ArrowUp />
      </Button>
      <Button
        variant="quiet"
        aria-label={`Move ${name} down`}
        disabled={index === count - 1}
        onClick={() => {
          onMove(index + 1);
        }}
      >
        <ArrowDown />
      </Button>
    </>
  );
}
