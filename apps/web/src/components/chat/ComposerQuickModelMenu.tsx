import type { ProviderDriverKind, ProviderInstanceId } from "@t3tools/contracts";
import {
  isReasoningControl,
  selectableProviderOptionChoices,
} from "@t3tools/client-runtime/model-traits";
import { T, useGT } from "gt-react";
import { CheckIcon } from "lucide-react";
import type { ReactNode } from "react";

import type { ProviderInstanceEntry } from "../../providerInstances";
import {
  Menu,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuSub,
  MenuSubPopup,
  MenuSubTrigger,
  MenuTrigger,
} from "../ui/menu";
import { Switch } from "../ui/switch";
import { ComposerControl, type ComposerControlSize } from "./ComposerControl";
import { useComposerMenuProps } from "./composerEventScope";
import { getTriggerDisplayModelName, type ModelEsque } from "./providerIconUtils";
import { type TraitsSelectionInput, useTraitsSelection } from "./TraitsPicker";

/** How many of the current provider's models the menu lists before "More models". */
const QUICK_MODEL_COUNT = 4;

function usableModels(models: ReadonlyArray<ModelEsque>) {
  return models.filter((model) => !model.isLegacy && !model.isUnavailable);
}

/**
 * The composer's model menu: the current provider's main models, effort, the rest of the
 * models, and fast mode. "All models" opens the full picker with search.
 */
export function ComposerQuickModelMenu(props: {
  activeInstanceId: ProviderInstanceId;
  model: string;
  instanceEntries: ReadonlyArray<ProviderInstanceEntry>;
  modelOptionsByInstance: ReadonlyMap<ProviderInstanceId, ReadonlyArray<ModelEsque>>;
  lockedProvider: ProviderDriverKind | null;
  traits: TraitsSelectionInput | null;
  size: ComposerControlSize;
  disabled: boolean;
  triggerClassName?: string;
  triggerSuffix?: ReactNode;
  getModelDisabledReason?: (instanceId: ProviderInstanceId, model: string) => string | null;
  onSelect: (instanceId: ProviderInstanceId, model: string) => void;
  onOpenAllModels: () => void;
}) {
  const gt = useGT();
  const floatingLayerProps = useComposerMenuProps();
  const activeEntry = props.instanceEntries.find(
    (entry) => entry.instanceId === props.activeInstanceId,
  );
  const activeModels = props.modelOptionsByInstance.get(props.activeInstanceId) ?? [];
  const selected = activeModels.find((model) => model.slug === props.model);
  const quickModels = usableModels(activeModels).slice(0, QUICK_MODEL_COUNT);
  // The open model stays listed up top even when it is not one of the first few.
  if (selected && !quickModels.includes(selected)) quickModels.push(selected);
  const otherActiveModels = activeModels.filter((model) => !quickModels.includes(model));
  const otherInstances = props.instanceEntries.filter(
    (entry) =>
      entry.instanceId !== props.activeInstanceId &&
      entry.enabled &&
      entry.isAvailable &&
      // A started thread keeps its provider; only its own driver's instances can take over.
      (props.lockedProvider === null || entry.driverKind === props.lockedProvider),
  );
  const modelLabel = selected
    ? getTriggerDisplayModelName(selected, activeEntry?.driverKind)
    : props.model;
  const modelItem = (instanceId: ProviderInstanceId, model: ModelEsque, shortcut?: number) => {
    const disabledReason = props.getModelDisabledReason?.(instanceId, model.slug) ?? null;
    const isSelected = instanceId === props.activeInstanceId && model.slug === props.model;
    return (
      <MenuItem
        key={`${instanceId}:${model.slug}`}
        disabled={disabledReason !== null}
        title={disabledReason ?? undefined}
        onClick={() => props.onSelect(instanceId, model.slug)}
      >
        <span className="min-w-0 flex-1 truncate">
          {getTriggerDisplayModelName(
            model,
            props.instanceEntries.find((entry) => entry.instanceId === instanceId)?.driverKind,
          )}
        </span>
        {isSelected ? (
          <CheckIcon aria-hidden="true" className="ms-3 size-4 text-primary" />
        ) : shortcut !== undefined ? (
          <span className="ms-3 text-muted-foreground text-xs tabular-nums">{shortcut}</span>
        ) : null}
      </MenuItem>
    );
  };

  return (
    <Menu>
      <MenuTrigger
        disabled={props.disabled}
        render={
          <ComposerControl
            size={props.size}
            className={props.triggerClassName}
            aria-label={gt`Model: ${{ model: modelLabel }}`}
            data-composer-quick-model-trigger
          />
        }
      >
        <span data-composer-control-label className="truncate">
          {modelLabel}
        </span>
        {props.triggerSuffix}
      </MenuTrigger>
      <MenuPopup
        side="top"
        align="end"
        className="min-w-64"
        {...floatingLayerProps}
        onKeyDown={(event) => {
          if (event.altKey || event.ctrlKey || event.metaKey) return;
          const model = quickModels[Number(event.key) - 1];
          if (!model) return;
          event.preventDefault();
          props.onSelect(props.activeInstanceId, model.slug);
        }}
      >
        <MenuGroup>
          {quickModels.map((model, index) => modelItem(props.activeInstanceId, model, index + 1))}
        </MenuGroup>
        {props.traits ? <EffortAndSpeed traits={props.traits} part="effort" /> : null}
        <MenuSeparator />
        <MenuSub>
          <MenuSubTrigger>
            <T>More models</T>
          </MenuSubTrigger>
          <MenuSubPopup className="max-h-96 min-w-60 overflow-y-auto">
            {otherActiveModels.length > 0 ? (
              <MenuGroup>
                {otherActiveModels.map((model) => modelItem(props.activeInstanceId, model))}
              </MenuGroup>
            ) : null}
            {otherInstances.map((entry) => {
              const models = usableModels(props.modelOptionsByInstance.get(entry.instanceId) ?? []);
              return models.length === 0 ? null : (
                <MenuGroup key={entry.instanceId}>
                  <MenuGroupLabel>{entry.displayName}</MenuGroupLabel>
                  {models.map((model) => modelItem(entry.instanceId, model))}
                </MenuGroup>
              );
            })}
            <MenuSeparator />
            <MenuItem onClick={props.onOpenAllModels}>
              <T>All models…</T>
            </MenuItem>
          </MenuSubPopup>
        </MenuSub>
        {props.traits ? <EffortAndSpeed traits={props.traits} part="speed" /> : null}
      </MenuPopup>
    </Menu>
  );
}

/** Effort as a submenu and fast mode as a switch, for the models that offer them. */
function EffortAndSpeed(props: { traits: TraitsSelectionInput; part: "effort" | "speed" }) {
  const traits = useTraitsSelection(props.traits);
  if (traits.modelIsUnavailable) return null;
  const effort = traits.selectDescriptors.find(
    (descriptor) => descriptor.id !== "serviceTier" && isReasoningControl(descriptor),
  );
  const speed = traits.selectDescriptors.find((descriptor) => descriptor.id === "serviceTier");
  const fast = traits.booleanDescriptors.find((descriptor) => descriptor.id === "fastMode");
  const effortChoices = effort ? selectableProviderOptionChoices(effort) : [];
  const currentEffort = effort ? traits.selectValue(effort) : null;
  return (
    <>
      {props.part === "effort" && effort && effortChoices.length > 0 ? (
        <>
          <MenuSeparator />
          <MenuSub>
            <MenuSubTrigger>
              <span className="flex-1">{effort.label}</span>
              <span className="ms-3 text-muted-foreground text-xs">
                {effortChoices.find((choice) => choice.id === currentEffort)?.label}
              </span>
            </MenuSubTrigger>
            <MenuSubPopup className="min-w-44">
              {effortChoices.map((choice) => (
                <MenuItem key={choice.id} onClick={() => traits.changeSelect(effort, choice.id)}>
                  <span className="flex-1">{choice.label}</span>
                  {choice.id === currentEffort ? (
                    <CheckIcon aria-hidden="true" className="ms-3 size-4 text-primary" />
                  ) : null}
                </MenuItem>
              ))}
            </MenuSubPopup>
          </MenuSub>
        </>
      ) : null}
      {props.part !== "speed" ? null : speed ? (
        <>
          <MenuSeparator />
          <MenuGroup>
            <MenuGroupLabel>{speed.label}</MenuGroupLabel>
            {selectableProviderOptionChoices(speed).map((choice) => (
              <MenuItem key={choice.id} onClick={() => traits.changeSelect(speed, choice.id)}>
                <span className="flex-1">{choice.label}</span>
                {choice.id === traits.selectValue(speed) ? (
                  <CheckIcon aria-hidden="true" className="ms-3 size-4 text-primary" />
                ) : null}
              </MenuItem>
            ))}
          </MenuGroup>
        </>
      ) : fast ? (
        <>
          <MenuSeparator />
          <MenuGroup>
            <MenuGroupLabel>{fast.label}</MenuGroupLabel>
            <MenuItem
              closeOnClick={false}
              onClick={() => traits.changeBoolean(fast.id, fast.currentValue !== true)}
            >
              <span className="flex-1">
                <T>Enable fast mode</T>
              </span>
              <Switch
                checked={fast.currentValue === true}
                tabIndex={-1}
                aria-hidden="true"
                className="pointer-events-none ms-3"
              />
            </MenuItem>
          </MenuGroup>
        </>
      ) : null}
    </>
  );
}
