import userEvent from "@testing-library/user-event";
import * as THREE from "three";
import * as CANNON from "cannon";

import type { Page } from "@/types/pages";

import { TowerDrop } from "@/core/TowerDrop";

const createContainer = (): Page => {
  const main = document.createElement("main") as Page;
  main.innerHTML = `
    <canvas class="tower-drop__webgl"></canvas>
    <div class="tower-drop__container" id="mainContainer">
      <p class="tower-drop__score">0</p>
      <div class="tower-drop__menu" style="display: flex">
        <div class="tower-drop__menu-wrapper">
          <h1 class="tower-drop__title">Tower Drop</h1>
          <h2 class="tower-drop__last-score">Last Score: 0</h2>
          <button class="tower-drop__button" id="playbtn">¡Play!</button>
        </div>
      </div>
    </div>
  `;
  return main;
};

const setContainerSize = (
  element: HTMLElement,
  width: number,
  height: number
): void => {
  Object.defineProperty(element, "clientWidth", {
    configurable: true,
    value: width,
  });
  Object.defineProperty(element, "clientHeight", {
    configurable: true,
    value: height,
  });
};

// jsdom has no PointerEvent: build a MouseEvent and attach pointerType.
const pointerDown = (
  target: EventTarget,
  { button = 0, pointerType = "touch" }: PointerEventInit = {}
): void => {
  const event = new MouseEvent("pointerdown", {
    bubbles: true,
    cancelable: true,
    button,
  });
  Object.defineProperty(event, "pointerType", { value: pointerType });
  target.dispatchEvent(event);
};

describe("TowerDrop", () => {
  let canvas: HTMLCanvasElement;
  let container: Page;
  let game: TowerDrop;
  let scrollToSpy: jest.SpyInstance;

  const getStage = (): HTMLCanvasElement =>
    container.querySelector<HTMLCanvasElement>(".tower-drop__webgl")!;

  beforeEach(() => {
    scrollToSpy = jest.spyOn(window, "scrollTo").mockImplementation(jest.fn());
    canvas = document.createElement("canvas");
    container = createContainer();
    document.body.appendChild(container);
    game = new TowerDrop(canvas, container);
  });

  afterEach(() => {
    game.dispose();
    document.body.innerHTML = "";
    document.documentElement.className = "";
    jest.clearAllMocks();
  });

  describe("initialization", () => {
    it("should create a Three.js scene", () => {
      expect(THREE.Scene).toHaveBeenCalledTimes(1);
    });

    it("should create an orthographic camera", () => {
      expect(THREE.OrthographicCamera).toHaveBeenCalledTimes(1);
    });

    it("should create a WebGL renderer with the provided canvas", () => {
      expect(THREE.WebGLRenderer).toHaveBeenCalledWith({
        canvas,
        antialias: true,
      });
    });

    it("should create a Cannon.js physics world", () => {
      expect(CANNON.World).toHaveBeenCalledTimes(1);
    });

    it("should expose the canvas as a public property", () => {
      expect(game.canvas).toBe(canvas);
    });

    it("should add ambient and directional lights to the scene", () => {
      expect(THREE.AmbientLight).toHaveBeenCalledTimes(1);
      expect(THREE.DirectionalLight).toHaveBeenCalledTimes(1);
    });

    it("should create the two initial base blocks", () => {
      expect(THREE.Mesh).toHaveBeenCalledTimes(2);
    });

    it("should size the camera from the container when it has a layout", () => {
      game.dispose();
      (THREE.OrthographicCamera as unknown as jest.Mock).mockClear();
      setContainerSize(container, 1200, 400);

      game = new TowerDrop(canvas, container);

      // aspect = 3 -> cameraHeight = 15 / 3 = 5
      expect(THREE.OrthographicCamera).toHaveBeenCalledWith(
        -7.5,
        7.5,
        2.5,
        -2.5,
        1,
        100
      );
    });

    it("should size the renderer from the container when it has a layout", () => {
      game.dispose();
      const rendererInstance = (THREE.WebGLRenderer as jest.Mock).mock
        .results[0]!.value;
      rendererInstance.setSize.mockClear();
      setContainerSize(container, 1200, 400);

      game = new TowerDrop(canvas, container);

      expect(rendererInstance.setSize).toHaveBeenCalledWith(1200, 400);
    });

    it("should not size the renderer from the window when the container has no layout yet", () => {
      const rendererInstance = (THREE.WebGLRenderer as jest.Mock).mock
        .results[0]!.value;
      expect(rendererInstance.setSize).not.toHaveBeenCalledWith(
        window.innerWidth,
        window.innerHeight
      );
      expect(rendererInstance.setSize).toHaveBeenCalledWith(1, 1);
    });
  });

  describe("event listeners", () => {
    let windowAddSpy: jest.SpyInstance;
    let containerAddSpy: jest.SpyInstance;

    beforeEach(() => {
      game.dispose();
      windowAddSpy = jest.spyOn(window, "addEventListener");
      containerAddSpy = jest.spyOn(container, "addEventListener");
      game = new TowerDrop(canvas, container);
    });

    it("should listen for pointerdown on the container", () => {
      expect(containerAddSpy).toHaveBeenCalledWith(
        "pointerdown",
        expect.any(Function)
      );
    });

    it("should not listen for click or touchstart to place blocks", () => {
      for (const spy of [windowAddSpy, containerAddSpy]) {
        expect(spy).not.toHaveBeenCalledWith("click", expect.any(Function));
        expect(spy).not.toHaveBeenCalledWith(
          "touchstart",
          expect.any(Function)
        );
      }
    });

    it("should listen for window resize as a fallback", () => {
      expect(windowAddSpy).toHaveBeenCalledWith("resize", expect.any(Function));
    });
  });

  describe("dispose", () => {
    it("should remove the resize event listener from window", () => {
      const removeEventListenerSpy = jest.spyOn(window, "removeEventListener");
      game.dispose();
      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        "resize",
        expect.any(Function)
      );
    });

    it("should remove the pointerdown event listener from the container", () => {
      const removeEventListenerSpy = jest.spyOn(
        container,
        "removeEventListener"
      );
      game.dispose();
      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        "pointerdown",
        expect.any(Function)
      );
    });

    it("should stop placing blocks after dispose", async () => {
      const score =
        container.querySelector<HTMLParagraphElement>(".tower-drop__score")!;
      const user = userEvent.setup();
      await user.click(container.querySelector<HTMLButtonElement>("#playbtn")!);
      game.dispose();
      pointerDown(getStage());
      expect(score.innerHTML).toBe("0");
    });

    it("should stop the animation loop", () => {
      const rendererInstance = (THREE.WebGLRenderer as jest.Mock).mock
        .results[0]!.value;
      game.dispose();
      expect(rendererInstance.setAnimationLoop).toHaveBeenCalledWith(null);
    });

    it("should call dispose on the WebGL renderer", () => {
      const rendererInstance = (THREE.WebGLRenderer as jest.Mock).mock
        .results[0]!.value;
      game.dispose();
      expect(rendererInstance.dispose).toHaveBeenCalled();
    });

    it("should clear the Three.js scene", () => {
      const sceneInstance = (THREE.Scene as unknown as jest.Mock).mock
        .results[0]!.value;
      game.dispose();
      expect(sceneInstance.clear).toHaveBeenCalled();
    });

    it("should remove all block bodies from the physics world", () => {
      const worldInstance = (CANNON.World as jest.Mock).mock.results[0]!.value;
      game.dispose();
      expect(worldInstance.remove).toHaveBeenCalled();
    });

    it("should remove the is-playing class from html and body", async () => {
      const playBtn = container.querySelector<HTMLButtonElement>("#playbtn")!;
      const user = userEvent.setup();
      await user.click(playBtn);
      expect(document.documentElement).toHaveClass("is-playing");
      expect(document.body).toHaveClass("is-playing");

      game.dispose();

      expect(document.documentElement).not.toHaveClass("is-playing");
      expect(document.body).not.toHaveClass("is-playing");
    });
  });

  describe("onWindowResize", () => {
    beforeEach(() => {
      setContainerSize(container, 1024, 768);
    });

    it("should update the renderer size on window resize", () => {
      const rendererInstance = (THREE.WebGLRenderer as jest.Mock).mock
        .results[0]!.value;
      rendererInstance.setSize.mockClear();
      window.dispatchEvent(new UIEvent("resize"));
      expect(rendererInstance.setSize).toHaveBeenCalledTimes(1);
    });

    it("should update the camera projection matrix on window resize", () => {
      const cameraInstance = (THREE.OrthographicCamera as unknown as jest.Mock)
        .mock.results[0]!.value;
      cameraInstance.updateProjectionMatrix.mockClear();
      window.dispatchEvent(new UIEvent("resize"));
      expect(cameraInstance.updateProjectionMatrix).toHaveBeenCalledTimes(1);
    });

    it("should re-render the scene on window resize", () => {
      const rendererInstance = (THREE.WebGLRenderer as jest.Mock).mock
        .results[0]!.value;
      rendererInstance.render.mockClear();
      window.dispatchEvent(new UIEvent("resize"));
      expect(rendererInstance.render).toHaveBeenCalledTimes(1);
    });

    it("should resize the renderer to the container size", () => {
      const rendererInstance = (THREE.WebGLRenderer as jest.Mock).mock
        .results[0]!.value;
      rendererInstance.setSize.mockClear();
      setContainerSize(container, 800, 200);
      window.dispatchEvent(new UIEvent("resize"));
      expect(rendererInstance.setSize).toHaveBeenCalledWith(800, 200);
    });

    it("should update the camera frustum to the container aspect ratio", () => {
      const cameraInstance = (THREE.OrthographicCamera as unknown as jest.Mock)
        .mock.results[0]!.value;
      setContainerSize(container, 800, 200);
      window.dispatchEvent(new UIEvent("resize"));
      // aspect = 4 -> cameraHeight = 15 / 4 = 3.75
      expect(cameraInstance.left).toBe(-7.5);
      expect(cameraInstance.right).toBe(7.5);
      expect(cameraInstance.top).toBe(1.875);
      expect(cameraInstance.bottom).toBe(-1.875);
    });

    it("should ignore a resize while the container has no layout", () => {
      const rendererInstance = (THREE.WebGLRenderer as jest.Mock).mock
        .results[0]!.value;
      const cameraInstance = (THREE.OrthographicCamera as unknown as jest.Mock)
        .mock.results[0]!.value;
      rendererInstance.setSize.mockClear();
      cameraInstance.updateProjectionMatrix.mockClear();
      setContainerSize(container, 0, 0);
      window.dispatchEvent(new UIEvent("resize"));
      expect(rendererInstance.setSize).not.toHaveBeenCalled();
      expect(cameraInstance.updateProjectionMatrix).not.toHaveBeenCalled();
    });
  });

  describe("container resize observer", () => {
    let resizeCallback: ResizeObserverCallback | undefined;
    const observe = jest.fn();
    const disconnect = jest.fn();

    class MockResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        resizeCallback = callback;
      }
      observe = observe;
      unobserve = jest.fn();
      disconnect = disconnect;
    }

    beforeEach(() => {
      game.dispose();
      Object.defineProperty(window, "ResizeObserver", {
        configurable: true,
        writable: true,
        value: MockResizeObserver,
      });
      game = new TowerDrop(canvas, container);
    });

    afterEach(() => {
      delete (window as { ResizeObserver?: unknown }).ResizeObserver;
      resizeCallback = undefined;
    });

    it("should observe the container", () => {
      expect(observe).toHaveBeenCalledWith(container);
    });

    it("should resize the renderer when the container changes size", () => {
      const rendererInstance = (THREE.WebGLRenderer as jest.Mock).mock
        .results[0]!.value;
      rendererInstance.setSize.mockClear();
      setContainerSize(container, 1000, 500);

      resizeCallback!([], {} as ResizeObserver);

      expect(rendererInstance.setSize).toHaveBeenCalledWith(1000, 500);
    });

    it("should disconnect the observer on dispose", () => {
      game.dispose();
      expect(disconnect).toHaveBeenCalled();
    });
  });

  describe("onGameStart", () => {
    let playBtn: HTMLButtonElement;

    beforeEach(() => {
      playBtn = container.querySelector<HTMLButtonElement>("#playbtn")!;
    });

    it("should hide the menu when the play button is clicked", async () => {
      const menu =
        container.querySelector<HTMLDivElement>(".tower-drop__menu")!;
      const user = userEvent.setup();
      await user.click(playBtn);
      expect(menu.style.display).toBe("none");
    });

    it("should show the score when the play button is clicked", async () => {
      const score =
        container.querySelector<HTMLParagraphElement>(".tower-drop__score")!;
      const user = userEvent.setup();
      await user.click(playBtn);
      expect(score.style.display).toBe("block");
    });

    it("should start the animation loop when play is clicked", async () => {
      const rendererInstance = (THREE.WebGLRenderer as unknown as jest.Mock)
        .mock.results[0]!.value;
      rendererInstance.setAnimationLoop.mockClear();
      const user = userEvent.setup();
      await user.click(playBtn);
      expect(rendererInstance.setAnimationLoop).toHaveBeenCalledWith(
        expect.any(Function)
      );
    });

    it("should reinitialize the blocks when play is clicked", async () => {
      (THREE.Mesh as unknown as jest.Mock).mockClear();
      const user = userEvent.setup();
      await user.click(playBtn);
      expect(THREE.Mesh).toHaveBeenCalledTimes(2);
    });

    it("should scroll the page back to the top", async () => {
      const user = userEvent.setup();
      await user.click(playBtn);
      expect(scrollToSpy).toHaveBeenCalledWith(0, 0);
    });

    it("should add the is-playing class to html and body", async () => {
      const user = userEvent.setup();
      await user.click(playBtn);
      expect(document.documentElement).toHaveClass("is-playing");
      expect(document.body).toHaveClass("is-playing");
    });

    it("should start the game when the play button is tapped", async () => {
      const menu =
        container.querySelector<HTMLDivElement>(".tower-drop__menu")!;
      const user = userEvent.setup();
      await user.pointer({ keys: "[TouchA]", target: playBtn });
      expect(menu.style.display).toBe("none");
      expect(document.body).toHaveClass("is-playing");
    });

    it("should not restart the game if it is already started", async () => {
      const menu =
        container.querySelector<HTMLDivElement>(".tower-drop__menu")!;
      const user = userEvent.setup();
      await user.click(playBtn);
      menu.style.display = "flex";
      await user.click(playBtn);
      expect(menu.style.display).toBe("flex");
    });
  });

  describe("onPointerDown", () => {
    describe("before game starts", () => {
      it("should not modify the score when game has not started", () => {
        const score =
          container.querySelector<HTMLParagraphElement>(".tower-drop__score")!;
        pointerDown(getStage());
        expect(score.innerHTML).toBe("0");
      });

      it("should not add the is-playing class to html or body", () => {
        pointerDown(getStage());
        expect(document.documentElement).not.toHaveClass("is-playing");
        expect(document.body).not.toHaveClass("is-playing");
      });
    });

    describe("after game starts", () => {
      let score: HTMLParagraphElement;
      let menu: HTMLDivElement;
      let lastScore: HTMLHeadingElement;
      let playBtn: HTMLButtonElement;

      beforeEach(async () => {
        playBtn = container.querySelector<HTMLButtonElement>("#playbtn")!;
        score =
          container.querySelector<HTMLParagraphElement>(".tower-drop__score")!;
        menu = container.querySelector<HTMLDivElement>(".tower-drop__menu")!;
        lastScore = container.querySelector<HTMLHeadingElement>(
          ".tower-drop__last-score"
        )!;
        const user = userEvent.setup();
        await user.click(playBtn);
      });

      it("should increment the score on a touch pointerdown", () => {
        pointerDown(getStage(), { pointerType: "touch" });
        expect(score.innerHTML).toBe("1");
      });

      it("should increment the score on a primary mouse button pointerdown", () => {
        pointerDown(getStage(), { pointerType: "mouse", button: 0 });
        expect(score.innerHTML).toBe("1");
      });

      it("should ignore pointerdown from secondary mouse buttons", () => {
        pointerDown(getStage(), { pointerType: "mouse", button: 1 });
        pointerDown(getStage(), { pointerType: "mouse", button: 2 });
        expect(score.innerHTML).toBe("0");
      });

      it("should ignore a right click made with user-event", async () => {
        const user = userEvent.setup();
        await user.pointer({ keys: "[MouseRight]", target: getStage() });
        expect(score.innerHTML).toBe("0");
      });

      it("should count a full tap (pointerdown + click) as a single move", async () => {
        const user = userEvent.setup();
        await user.pointer({ keys: "[TouchA]", target: getStage() });
        expect(score.innerHTML).toBe("1");
      });

      it("should count a full mouse click as a single move", async () => {
        const user = userEvent.setup();
        await user.click(getStage());
        expect(score.innerHTML).toBe("1");
      });

      it("should not place a block on click events alone", () => {
        getStage().dispatchEvent(new MouseEvent("click", { bubbles: true }));
        window.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        expect(score.innerHTML).toBe("0");
      });

      it("should ignore pointerdown events outside the page container", () => {
        pointerDown(document.body);
        expect(score.innerHTML).toBe("0");
      });

      it("should not react when the click target is the play button", async () => {
        const user = userEvent.setup();
        await user.click(playBtn);
        expect(score.innerHTML).toBe("0");
      });

      it("should not react when the play button is tapped", async () => {
        const user = userEvent.setup();
        await user.pointer({ keys: "[TouchA]", target: playBtn });
        expect(score.innerHTML).toBe("0");
      });

      it("should show the menu on game over", () => {
        const topBlockMesh = (THREE.Mesh as unknown as jest.Mock).mock
          .results[3]!.value;
        topBlockMesh.position.x = 10;
        pointerDown(getStage());
        expect(menu.style.display).toBe("flex");
      });

      it("should reset the score display on game over", () => {
        const topBlockMesh = (THREE.Mesh as unknown as jest.Mock).mock
          .results[3]!.value;
        topBlockMesh.position.x = 10;
        score.innerHTML = "5";
        pointerDown(getStage());
        expect(score.innerHTML).toBe("0");
      });

      it("should update the last score on game over", () => {
        const topBlockMesh = (THREE.Mesh as unknown as jest.Mock).mock
          .results[3]!.value;
        topBlockMesh.position.x = 10;
        score.innerHTML = "7";
        pointerDown(getStage());
        expect(lastScore.innerHTML).toBe("Last Score: 7");
      });

      it("should remove the is-playing class from html and body on game over", () => {
        const topBlockMesh = (THREE.Mesh as unknown as jest.Mock).mock
          .results[3]!.value;
        topBlockMesh.position.x = 10;
        expect(document.documentElement).toHaveClass("is-playing");
        expect(document.body).toHaveClass("is-playing");
        pointerDown(getStage());
        expect(document.documentElement).not.toHaveClass("is-playing");
        expect(document.body).not.toHaveClass("is-playing");
      });

      it("should keep the is-playing class after a successful placement", () => {
        pointerDown(getStage());
        expect(document.documentElement).toHaveClass("is-playing");
        expect(document.body).toHaveClass("is-playing");
      });

      describe("clicks on the content below the game", () => {
        let info: HTMLElement;
        let footer: HTMLElement;

        beforeEach(() => {
          info = document.createElement("section");
          info.className = "tower-drop-info";
          info.innerHTML = `<h2>How to play</h2><p>Some <strong>text</strong></p>`;
          footer = document.createElement("footer");
          footer.className = "tower-drop-footer";
          footer.innerHTML = `<a href="#">Source code on GitHub</a>`;
          document.body.append(info, footer);
        });

        it("should ignore a click on the .tower-drop-info section", async () => {
          const user = userEvent.setup();
          await user.click(info);
          expect(score.innerHTML).toBe("0");
        });

        it("should ignore a click on an element nested inside .tower-drop-info", async () => {
          const user = userEvent.setup();
          await user.click(info.querySelector("strong")!);
          expect(score.innerHTML).toBe("0");
        });

        it("should ignore a click inside the .tower-drop-footer", async () => {
          const user = userEvent.setup();
          await user.click(footer.querySelector("a")!);
          expect(score.innerHTML).toBe("0");
        });

        it("should not end the game when clicking .tower-drop-info", async () => {
          const topBlockMesh = (THREE.Mesh as unknown as jest.Mock).mock
            .results[3]!.value;
          topBlockMesh.position.x = 10;
          const user = userEvent.setup();
          await user.click(info);
          expect(menu.style.display).toBe("none");
          expect(document.body).toHaveClass("is-playing");
        });

        it("should still count clicks outside the ignored areas", async () => {
          const user = userEvent.setup();
          await user.click(info);
          await user.click(container);
          expect(score.innerHTML).toBe("1");
        });

        it("should ignore pointerdown inside an ignored area within the container", () => {
          const nested = document.createElement("div");
          nested.className = "tower-drop-info";
          nested.innerHTML = `<p>Nested text</p>`;
          container.append(nested);
          pointerDown(nested.querySelector("p")!);
          expect(score.innerHTML).toBe("0");
        });
      });

      it("should stop the animation on game over", () => {
        const rendererInstance = (THREE.WebGLRenderer as jest.Mock).mock
          .results[0]!.value;
        const topBlockMesh = (THREE.Mesh as unknown as jest.Mock).mock
          .results[3]!.value;
        topBlockMesh.position.x = 10;
        rendererInstance.setAnimationLoop.mockClear();
        pointerDown(getStage());
        expect(rendererInstance.setAnimationLoop).toHaveBeenCalledWith(null);
      });
    });
  });
});
