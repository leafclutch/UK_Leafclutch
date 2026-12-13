import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import MobileNavigation from "@/components/sections/MobileNavigation";

afterEach(() => {
  cleanup();
});

const navigationLinks = [
  { label: "Home", href: "#home" },
  { label: "About", href: "#about" },
  { label: "Services", href: "#services" },
];

describe("MobileNavigation", () => {
  it("renders with the menu initially closed", () => {
    render(<MobileNavigation navigationLinks={navigationLinks} />);

    expect(
      screen.getByRole("button", { name: "Open navigation menu" }),
    ).toHaveAttribute("aria-expanded", "false");

    expect(
      screen.queryByRole("navigation", { name: "Mobile navigation" }),
    ).not.toBeInTheDocument();
  });

  it("opens the menu when the toggle button is clicked", async () => {
    const user = userEvent.setup();

    render(<MobileNavigation navigationLinks={navigationLinks} />);

    await user.click(
      screen.getByRole("button", { name: "Open navigation menu" }),
    );

    expect(
      screen.getByRole("navigation", { name: "Mobile navigation" }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Close navigation menu" }),
    ).toHaveAttribute("aria-expanded", "true");
  });

  it("closes the menu when the toggle button is clicked again", async () => {
    const user = userEvent.setup();

    render(<MobileNavigation navigationLinks={navigationLinks} />);

    await user.click(
      screen.getByRole("button", { name: "Open navigation menu" }),
    );

    await user.click(
      screen.getByRole("button", { name: "Close navigation menu" }),
    );

    expect(
      screen.queryByRole("navigation", { name: "Mobile navigation" }),
    ).not.toBeInTheDocument();
  });

  it("renders the provided navigation links", async () => {
    const user = userEvent.setup();

    render(<MobileNavigation navigationLinks={navigationLinks} />);

    await user.click(
      screen.getByRole("button", { name: "Open navigation menu" }),
    );

    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute(
      "href",
      "#home",
    );

    expect(screen.getByRole("link", { name: "About" })).toHaveAttribute(
      "href",
      "#about",
    );

    expect(screen.getByRole("link", { name: "Services" })).toHaveAttribute(
      "href",
      "#services",
    );
  });

  it("closes the menu when a navigation link is clicked", async () => {
    const user = userEvent.setup();

    render(<MobileNavigation navigationLinks={navigationLinks} />);

    await user.click(
      screen.getByRole("button", { name: "Open navigation menu" }),
    );

    await user.click(screen.getByRole("link", { name: "About" }));

    expect(
      screen.queryByRole("navigation", { name: "Mobile navigation" }),
    ).not.toBeInTheDocument();
  });

  it("renders the Contact Us link and closes the menu when clicked", async () => {
    const user = userEvent.setup();

    render(<MobileNavigation navigationLinks={navigationLinks} />);

    await user.click(
      screen.getByRole("button", { name: "Open navigation menu" }),
    );

    const contactLink = screen.getByRole("link", { name: "Contact Us" });

    expect(contactLink).toHaveAttribute("href", "#contact");

    await user.click(contactLink);

    expect(
      screen.queryByRole("navigation", { name: "Mobile navigation" }),
    ).not.toBeInTheDocument();
  });

  it("closes the menu and returns focus to the toggle button when Escape is pressed", async () => {
    const user = userEvent.setup();

    render(<MobileNavigation navigationLinks={navigationLinks} />);

    const menuButton = screen.getByRole("button", {
      name: "Open navigation menu",
    });

    await user.click(menuButton);

    await user.keyboard("{Escape}");

    expect(
      screen.queryByRole("navigation", { name: "Mobile navigation" }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Open navigation menu" }),
    ).toHaveFocus();
  });
});
