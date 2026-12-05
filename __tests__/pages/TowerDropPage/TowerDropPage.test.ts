import { screen } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import * as THREE from "three";

import type { Page } from "@/types/pages";

import TowerDropPage from "@/pages/TowerDropPage/TowerDropPage";

let page: Page | undefined;

const renderPage = (): Page => {
  page = TowerDropPage();
  document.body.appendChild(page);
  return page;
};

describe("TowerDropPage", () => {
  afterEach(() => {
    page?.cleanup?.();
    document.body.innerHTML = "";
    window.history.replaceState(null, "", window.location.pathname);
    jest.restoreAllMocks();
  });

  describe("rendering", () => {
    it("should render a main element with the tower-drop-page class", () => {
      renderPage();
      expect(screen.getByRole("main")).toHaveClass("tower-drop-page");
    });

    it("should render the webgl canvas element", () => {
      renderPage();
      expect(
        document.querySelector<HTMLCanvasElement>(".tower-drop__webgl")
      ).toBeInTheDocument();
    });

    it("should render the score element with an initial value of 0", () => {
      renderPage();
      const score =
        document.querySelector<HTMLParagraphElement>(".tower-drop__score");
      expect(score).toBeInTheDocument();
      expect(score).toHaveTextContent("0");
    });

    it("should render the menu container", () => {
      renderPage();
      expect(
        document.querySelector<HTMLDivElement>(".tower-drop__menu")
      ).toBeInTheDocument();
    });

    it("should render the game title", () => {
      renderPage();
      expect(
        screen.getByRole("heading", { name: "Tower Drop", level: 1 })
      ).toBeInTheDocument();
    });

    it("should render the last score heading with initial value", () => {
      renderPage();
      expect(
        screen.getByRole("heading", { name: /Last Score: 0/i, level: 2 })
      ).toBeInTheDocument();
    });

    it("should render the play button", () => {
      renderPage();
      expect(
        screen.getByRole("button", { name: "Start game" })
      ).toBeInTheDocument();
    });

    it("should render the play button with the correct id", () => {
      renderPage();
      expect(
        screen.getByRole("button", { name: "Start game" })
      ).toHaveAttribute("id", "playbtn");
    });

    it("should render the play button inside the menu wrapper", () => {
      renderPage();
      const wrapper = document.querySelector<HTMLDivElement>(
        ".tower-drop__menu-wrapper"
      );
      expect(
        wrapper?.querySelector<HTMLButtonElement>("#playbtn")
      ).toBeInTheDocument();
    });
  });

  describe("how to play link", () => {
    it("should render a link to the #how-to-play section", () => {
      renderPage();
      expect(screen.getByRole("link", { name: "How to play" })).toHaveAttribute(
        "href",
        "#how-to-play"
      );
    });

    it("should render the link with the tower-drop__how-to-play class", () => {
      renderPage();
      expect(screen.getByRole("link", { name: "How to play" })).toHaveClass(
        "tower-drop__how-to-play"
      );
    });

    it("should render the link inside the menu, right below the play button", () => {
      renderPage();
      const menu = document.querySelector<HTMLDivElement>(".tower-drop__menu");
      const playButton = screen.getByRole("button", { name: "Start game" });
      const link = screen.getByRole("link", { name: "How to play" });
      expect(menu).toContainElement(link);
      expect(playButton.nextElementSibling).toBe(link);
    });

    it("should not start the game when the link is clicked", async () => {
      renderPage();
      const rendererInstance = (THREE.WebGLRenderer as jest.Mock).mock
        .results[0]!.value;
      rendererInstance.setAnimationLoop.mockClear();
      const menu = document.querySelector<HTMLDivElement>(".tower-drop__menu")!;
      const score =
        document.querySelector<HTMLParagraphElement>(".tower-drop__score")!;
      const user = userEvent.setup();

      await user.click(screen.getByRole("link", { name: "How to play" }));

      expect(menu.style.display).not.toBe("none");
      expect(score.style.display).not.toBe("block");
      expect(score).toHaveTextContent("0");
      expect(document.body).not.toHaveClass("is-playing");
      expect(rendererInstance.setAnimationLoop).not.toHaveBeenCalledWith(
        expect.any(Function)
      );
    });

    it("should follow the link to #how-to-play when it is tapped", async () => {
      renderPage();
      const user = userEvent.setup();

      await user.pointer({
        keys: "[TouchA]",
        target: screen.getByRole("link", { name: "How to play" }),
      });

      expect(window.location.hash).toBe("#how-to-play");
      expect(document.body).not.toHaveClass("is-playing");
    });
  });

  describe("touch input", () => {
    it("should start the game when the play button is tapped", async () => {
      renderPage();
      const menu = document.querySelector<HTMLDivElement>(".tower-drop__menu")!;
      const user = userEvent.setup();

      await user.pointer({
        keys: "[TouchA]",
        target: screen.getByRole("button", { name: "Start game" }),
      });

      expect(menu.style.display).toBe("none");
      expect(document.documentElement).toHaveClass("is-playing");
      expect(document.body).toHaveClass("is-playing");
    });

    it("should place one block per tap on the canvas", async () => {
      renderPage();
      const canvas =
        document.querySelector<HTMLCanvasElement>(".tower-drop__webgl")!;
      const score =
        document.querySelector<HTMLParagraphElement>(".tower-drop__score")!;
      const user = userEvent.setup();

      await user.pointer({
        keys: "[TouchA]",
        target: screen.getByRole("button", { name: "Start game" }),
      });
      await user.pointer({ keys: "[TouchA]", target: canvas });

      expect(score).toHaveTextContent("1");
    });
  });

  describe("cleanup", () => {
    it("should expose a cleanup method", () => {
      const page = renderPage();
      expect(typeof page.cleanup).toBe("function");
    });

    it("should not throw when cleanup is called", () => {
      const page = renderPage();
      expect(() => {
        page.cleanup!();
      }).not.toThrow();
    });
  });
});
