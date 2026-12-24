import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      toastOptions={{
        // Phone-app style: a small dark pill with centred text and no icon or card.
        unstyled: true,
        classNames: {
          toast: "flex w-full justify-center",
          content: "max-w-[85%] rounded-full bg-ink/85 px-5 py-2.5 text-center text-sm leading-5 text-on-media shadow-lg",
          icon: "hidden",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
