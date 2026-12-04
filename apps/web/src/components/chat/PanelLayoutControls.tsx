import {
  EllipsisIcon,
  FileDiffIcon,
  FolderIcon,
  GlobeIcon,
  ListIcon,
  PanelRightIcon,
  Maximize2Icon,
  Minimize2Icon,
  TerminalIcon,
  type LucideIcon,
} from "lucide-react";
import { useGT } from "gt-react";
import { memo, type ReactNode, useRef } from "react";

import { cn } from "~/lib/utils";
import { requestWorkspaceContentFocus } from "~/lib/workspaceFocus";

import { Menu, MenuItem, MenuPopup, MenuTrigger } from "../ui/menu";
import { useMobileSidebarSheetMounted } from "../ui/sidebar";
import { Toggle } from "../ui/toggle";
import { Button } from "../ui/button";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";

export type PaneView = "diff" | "files" | "preview";

export interface PaneMenuAction {
  readonly id: string;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly available: boolean;
  readonly onSelect: () => void;
}

export interface PanelLayoutControlsProps {
  terminalAvailable: boolean;
  terminalOpen: boolean;
  terminalShortcutLabel: string | null;
  threadPanelOpen: boolean;
  threadPanelShortcutLabel: string | null;
  /** The surface the pane shows, when details does not cover it. */
  activePaneView: PaneView | null;
  diffAvailable: boolean;
  filesAvailable: boolean;
  browserAvailable: boolean;
  moreActions: readonly PaneMenuAction[];
  onToggleTerminal: () => void;
  onToggleThreadPanel: () => void;
  onTogglePaneView: (view: PaneView) => void;
}

function PaneToggle(props: {
  label: string;
  tooltip?: string;
  icon: LucideIcon;
  pressed: boolean;
  disabled?: boolean;
  onToggle: () => void;
  dataAttribute?: string;
}) {
  const Icon = props.icon;
  return (
    <SharedTooltipTrigger
      render={
        <span
          className="flex shrink-0"
          {...(props.dataAttribute ? { [props.dataAttribute]: "" } : {})}
        />
      }
      label={props.tooltip ?? props.label}
      side="bottom"
    >
      <Toggle
        className="shrink-0 [-webkit-app-region:no-drag]"
        pressed={props.pressed}
        onPressedChange={props.onToggle}
        aria-label={props.label}
        variant="ghost"
        size="sm"
        disabled={props.disabled ?? false}
      >
        <Icon className="size-4" />
      </Toggle>
    </SharedTooltipTrigger>
  );
}

export const PanelLayoutControls = memo(function PanelLayoutControls(
  props: PanelLayoutControlsProps,
) {
  const gt = useGT();
  const withShortcut = (label: string, shortcut: string | null) =>
    shortcut ? `${label} (${shortcut})` : label;
  const availableMore = props.moreActions.filter((action) => action.available);
  return (
    <div
      className="flex h-full shrink-0 items-center gap-1 [-webkit-app-region:no-drag]"
      data-panel-layout-controls
    >
      <PaneToggle
        label={gt`Toggle thread details`}
        tooltip={withShortcut(gt`Thread details`, props.threadPanelShortcutLabel)}
        icon={ListIcon}
        pressed={props.threadPanelOpen}
        onToggle={props.onToggleThreadPanel}
        dataAttribute="data-thread-panel-toggle"
      />
      <PaneToggle
        label={gt`Toggle terminal drawer`}
        tooltip={
          props.terminalAvailable
            ? withShortcut(gt`Terminal`, props.terminalShortcutLabel)
            : gt`Terminal drawer is unavailable`
        }
        icon={TerminalIcon}
        pressed={props.terminalOpen}
        disabled={!props.terminalAvailable}
        onToggle={props.onToggleTerminal}
      />
      <PaneToggle
        label={gt`Diff`}
        icon={FileDiffIcon}
        pressed={props.activePaneView === "diff"}
        disabled={!props.diffAvailable}
        onToggle={() => props.onTogglePaneView("diff")}
      />
      <PaneToggle
        label={gt`Browser`}
        icon={GlobeIcon}
        pressed={props.activePaneView === "preview"}
        disabled={!props.browserAvailable}
        onToggle={() => props.onTogglePaneView("preview")}
      />
      <PaneToggle
        label={gt`Files`}
        icon={FolderIcon}
        pressed={props.activePaneView === "files"}
        disabled={!props.filesAvailable}
        onToggle={() => props.onTogglePaneView("files")}
      />
      {availableMore.length > 0 ? (
        <Menu>
          <SharedTooltipTrigger
            render={
              <MenuTrigger
                render={
                  <Button
                    aria-label={gt`More panels`}
                    className="shrink-0 [-webkit-app-region:no-drag]"
                    size="icon-sm"
                    variant="ghost"
                  />
                }
              />
            }
            label={gt`More`}
            side="bottom"
          >
            <EllipsisIcon className="size-4" />
          </SharedTooltipTrigger>
          <MenuPopup align="end" side="bottom" sideOffset={6}>
            {availableMore.map((action) => {
              const Icon = action.icon;
              return (
                <MenuItem key={action.id} onClick={action.onSelect}>
                  <Icon />
                  {action.label}
                </MenuItem>
              );
            })}
          </MenuPopup>
        </Menu>
      ) : null}
    </div>
  );
});

/** The right panel toggle for pages without a thread, such as Pull requests and Issues. */
export const RightPanelToggleControl = memo(function RightPanelToggleControl(props: {
  available: boolean;
  open: boolean;
  shortcutLabel: string | null;
  unavailableLabel: string;
  onToggle: () => void;
}) {
  const gt = useGT();
  const closeFromPanelByPointer = useRef(false);
  return (
    <SharedTooltipTrigger
      render={<span className="flex shrink-0" />}
      label={
        props.available
          ? props.shortcutLabel
            ? gt`Toggle right panel (${{ shortcut: props.shortcutLabel }})`
            : gt`Toggle right panel`
          : props.unavailableLabel
      }
      side="bottom"
    >
      <Toggle
        className="shrink-0 [-webkit-app-region:no-drag]"
        pressed={props.open}
        onPointerDown={() => {
          // The press moves focus onto this button, so read where it was first.
          closeFromPanelByPointer.current =
            props.open && document.activeElement?.closest('[data-workspace-area="panel"]') != null;
        }}
        onPressedChange={(_pressed, { event }) => {
          const isPointerClick = event instanceof MouseEvent && event.detail > 0;
          const shouldFocusChat = isPointerClick && closeFromPanelByPointer.current;
          closeFromPanelByPointer.current = false;
          props.onToggle();
          if (shouldFocusChat) requestWorkspaceContentFocus();
        }}
        aria-label={gt`Toggle right panel`}
        data-right-panel-toggle
        variant="ghost"
        size="sm"
        disabled={!props.available}
      >
        <PanelRightIcon className="size-4" />
      </Toggle>
    </SharedTooltipTrigger>
  );
});

export const RightPanelMaximizeControl = memo(function RightPanelMaximizeControl({
  maximized,
  onToggle,
  shortcutLabel,
}: {
  maximized: boolean;
  onToggle: () => void;
  shortcutLabel: string | null;
}) {
  const gt = useGT();
  const label = maximized ? gt`Restore panel size` : gt`Maximize panel`;
  const tooltipLabel = shortcutLabel
    ? maximized
      ? gt`Restore panel size (${{ shortcut: shortcutLabel }})`
      : gt`Maximize panel (${{ shortcut: shortcutLabel }})`
    : label;
  return (
    <SharedTooltipTrigger
      render={
        <Toggle
          className="shrink-0 [-webkit-app-region:no-drag]"
          pressed={maximized}
          onPressedChange={onToggle}
          aria-label={label}
          variant="ghost"
          size="sm"
        >
          {maximized ? <Minimize2Icon className="size-4" /> : <Maximize2Icon className="size-4" />}
        </Toggle>
      }
      label={tooltipLabel}
      side="bottom"
    />
  );
});

/** The window's top-right panel controls. */
export function WorkspaceTitlebarControls(props: { readonly children: ReactNode }) {
  const mobileSidebarSheetMounted = useMobileSidebarSheetMounted();
  return (
    <div
      className={cn(
        "pointer-events-none fixed top-[var(--workspace-controls-top)] right-[var(--workspace-controls-right)] z-50 mr-px flex h-[var(--workspace-topbar-height)] items-center gap-1 [-webkit-app-region:no-drag]",
        mobileSidebarSheetMounted && "hidden",
      )}
      data-workspace-titlebar-controls
    >
      <div className="pointer-events-auto flex h-full items-center">{props.children}</div>
    </div>
  );
}
