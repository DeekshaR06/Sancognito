import { zodResolver } from "@hookform/resolvers/zod";
import { CreateEventSchema, type CreateEvent } from "@santashift/contracts";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import { api, useRefresh } from "../api";
import { Shell } from "../components/Shell";
import { Button, Card, CardTitle, Check, ErrorMessage, Input } from "../components/ui";
import { addDays, todayIST } from "../lib/format";

const DATES = [
  ["registrationClosesOn", "Wishlists finished by", "After this you close registration."],
  ["drawDate", "Draw day", "Everyone finds out who they are gifting."],
  ["deliveryDeadline", "Gifts delivered by", "Leave time for courier delays."],
  ["revealDate", "Reveal day", "The reveal unlocks on this day, India time."],
] as const;

export default function NewEvent() {
  const navigate = useNavigate();
  const refresh = useRefresh();
  const t = todayIST();
  const { register, handleSubmit, formState: { errors } } = useForm<CreateEvent>({
    resolver: zodResolver(CreateEventSchema),
    defaultValues: {
      name: "", minBudget: 300, maxBudget: 1000, organizerPlays: true,
      registrationClosesOn: addDays(t, 2), drawDate: addDays(t, 3), deliveryDeadline: addDays(t, 9), revealDate: addDays(t, 10),
    },
  });
  const create = useMutation({
    mutationFn: api.createEvent,
    onSuccess: async ({ eventId }) => { await refresh(); navigate(`/events/${eventId}/organizer`, { replace: true }); },
  });
  const money = { valueAsNumber: true };
  const moneyError = (m?: string) => m && (m.includes("<=") ? "The highest budget must be at least the lowest one." : "Enter a whole number of rupees.");
  return (
    <Shell back={{ to: "/dashboard", label: "All exchanges" }} title="Create an exchange" subtitle="Dates and budget cannot be changed later, so take a moment to check them." narrow>
      <form onSubmit={handleSubmit((v) => create.mutate(v))} className="grid gap-6" noValidate>
        <Card>
          <CardTitle>The basics</CardTitle>
          <div className="grid gap-5 sm:grid-cols-2">
            <Input className="sm:col-span-2" label="Name of your exchange" placeholder="Hostel friends Christmas" maxLength={80} {...register("name")} error={errors.name && "Give your exchange a name."} />
            <Input label="Lowest budget (₹)" type="number" inputMode="numeric" min={0} {...register("minBudget", money)} error={moneyError(errors.minBudget?.message)} />
            <Input label="Highest budget (₹)" type="number" inputMode="numeric" min={0} {...register("maxBudget", money)} error={moneyError(errors.maxBudget?.message)} />
          </div>
        </Card>
        <Card>
          <CardTitle>The dates</CardTitle>
          <div className="grid gap-5 sm:grid-cols-2">
            {DATES.map(([name, label, hint]) => (
              <Input key={name} type="date" label={label} hint={hint} {...register(name)}
                error={errors[name] && (errors[name]?.message?.startsWith("Dates") ? "Dates must run in order: wishlists, draw, delivery, reveal." : "Choose a date.")} />
            ))}
          </div>
        </Card>
        <Card><Check label="I want to take part too" hint="You will give and receive a gift like everyone else. As the organizer you still never see who has whom." {...register("organizerPlays")} /></Card>
        <ErrorMessage error={create.error} />
        <Button type="submit" busy={create.isPending} className="justify-self-start">Create exchange</Button>
      </form>
    </Shell>
  );
}
