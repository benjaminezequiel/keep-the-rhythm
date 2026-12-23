import { Notice } from "obsidian";
import { v4 as uuidv4 } from "uuid";
import React, { useEffect, useRef, useState } from "react";
import { TransitionGroup, CSSTransition } from "react-transition-group";
import {
	DndContext,
	KeyboardSensor,
	PointerSensor,
	useSensor,
	useSensors,
	type DragEndEvent,
} from "@dnd-kit/core";
import {
	SortableContext,
	sortableKeyboardCoordinates,
	useSortable,
	verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CalculationType, SlotConfig, TargetCount, Unit } from "@/defs/types";
import { Slot } from "./Slot";
import { moveSlot } from "./slotOrder";
import { state } from "@/core/pluginState";

type SlotWithUuid = SlotConfig & { uuid?: string };

interface SlotWrapperProps {
	slots: SlotConfig[] | undefined;
	isCodeBlock?: boolean;
}

// Rendered inside CSSTransition (the direct TransitionGroup child).
const SortableSlotContent = ({
	slot,
	index,
	isCodeBlock,
	nodeRef,
	onDelete,
}: {
	slot: SlotWithUuid;
	index: number;
	isCodeBlock?: boolean;
	nodeRef: React.MutableRefObject<HTMLDivElement | null>;
	onDelete: (index: number) => void;
}) => {
	const {
		attributes,
		listeners,
		setNodeRef,
		transform,
		transition,
		isDragging,
	} = useSortable({ id: slot.uuid!, disabled: !!isCodeBlock });

	return (
		<div
			ref={(node) => {
				nodeRef.current = node;
				setNodeRef(node);
			}}
			style={{
				transform: CSS.Transform.toString(transform),
				transition,
			}}
			className={
				isDragging
					? "slot__draggable slot--dragging"
					: !isCodeBlock
						? "slot__draggable"
						: undefined
			}
			{...attributes}
			{...listeners}
		>
			<Slot
				index={index}
				option={slot.option}
				unit={slot.unit}
				calc={slot.calc}
				onDelete={onDelete}
				isCodeBlock={isCodeBlock}
			/>
		</div>
	);
};

export const SlotWrapper = ({ slots, isCodeBlock }: SlotWrapperProps) => {
	const [slotsState, setSlotsState] = useState<SlotWithUuid[] | undefined>(
		() => slots?.map((slot) => ({ ...slot, uuid: uuidv4() })),
	);

	// Create refs for each slot to avoid findDOMNode warning
	const nodeRefs = useRef<{
		[key: string]: React.MutableRefObject<HTMLDivElement | null>;
	}>({});

	const sensors = useSensors(
		// The distance threshold keeps plain clicks (menu/delete buttons)
		// from starting a drag.
		useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
		useSensor(KeyboardSensor, {
			coordinateGetter: sortableKeyboardCoordinates,
		}),
	);

	const updateSlots = () => {
		const currentSettings = state.plugin.data.settings.sidebarConfig.slots;
		const updatedSlots = currentSettings.map((slot) => {
			const existingSlot = slotsState?.find(
				(s) => s.index === slot.index,
			);
			return { ...slot, uuid: existingSlot?.uuid || uuidv4() };
		});

		setSlotsState(updatedSlots);
	};

	useEffect(() => {
		if (!isCodeBlock) {
			updateSlots();
		}
	}, []);

	const handleDeleteClick = (index: number) => {
		const newSlots = state.plugin.data.settings.sidebarConfig.slots.filter(
			(_, i) => i !== index,
		);

		newSlots.forEach((slot, i) => {
			slot.index = i;
		});

		if (state.plugin && state.plugin.data && state.plugin.data.settings) {
			state.plugin.data.settings.sidebarConfig.slots = newSlots;
		}

		void state.plugin.quietSave();

		// Filter by uuid instead of index to maintain proper transition
		setSlotsState((prevSlots) => {
			if (!prevSlots) return prevSlots;
			const slotToDelete = prevSlots[index];
			return prevSlots.filter((slot) => slot.uuid !== slotToDelete.uuid);
		});
	};

	const handleAddClick = () => {
		if (slotsState && slotsState?.length >= 10) {
			new Notice("Maximum of 10 slots per view! (At least for now)");
			return;
		}
		const newSlot: SlotConfig = {
			index: state.plugin.data.settings.sidebarConfig.slots.length,
			option: TargetCount.CURRENT_FILE,
			unit: state.plugin.data.settings.preferredUnit ?? Unit.WORD,
			calc: CalculationType.TOTAL,
		};

		const updatedSlots = [
			...state.plugin.data.settings.sidebarConfig.slots,
			newSlot,
		];

		if (state.plugin && state.plugin.data && state.plugin.data.settings) {
			state.plugin.data.settings.sidebarConfig.slots = updatedSlots;
		}

		void state.plugin.quietSave();

		setSlotsState([...(slotsState || []), { ...newSlot, uuid: uuidv4() }]);
	};

	// Create or get ref for each slot
	const getNodeRef = (uuid: string) => {
		if (!nodeRefs.current[uuid]) {
			nodeRefs.current[uuid] = { current: null };
		}
		return nodeRefs.current[uuid];
	};

	// Move only on drop: reordering the array mid-drag resets the
	// dragged item's transform, making it flash to its new spot before
	// snapping back to the pointer. dnd-kit shifts the siblings live
	// via transforms instead, so the array stays stable while dragging.
	const handleDragEnd = ({ active, over }: DragEndEvent) => {
		if (!over || active.id === over.id) return;
		const from = slotsState?.findIndex((slot) => slot.uuid === active.id);
		const to = slotsState?.findIndex((slot) => slot.uuid === over.id);
		if (from === undefined || to === undefined || from < 0 || to < 0) {
			return;
		}
		const reordered = moveSlot(
			state.plugin.data.settings.sidebarConfig.slots,
			from,
			to,
		);
		reordered.forEach((slot, i) => {
			slot.index = i;
		});
		state.plugin.data.settings.sidebarConfig.slots = reordered;
		void state.plugin.quietSave();
		setSlotsState((prev) => (prev ? moveSlot(prev, from, to) : prev));
	};

	return (
		<DndContext sensors={sensors} onDragEnd={handleDragEnd}>
			<div className="slot__section">
				<SortableContext
					items={slotsState?.map((slot) => slot.uuid!) ?? []}
					strategy={verticalListSortingStrategy}
				>
					<TransitionGroup className="slot__list">
						{slotsState?.map((slot, i) => (
							<CSSTransition
								key={slot.uuid}
								timeout={500}
								classNames="slot-fade"
								unmountOnExit
								nodeRef={getNodeRef(slot.uuid!)}
							>
								<SortableSlotContent
									slot={slot}
									index={i}
									isCodeBlock={isCodeBlock}
									nodeRef={getNodeRef(slot.uuid!)}
									onDelete={handleDeleteClick}
								/>
							</CSSTransition>
						))}
					</TransitionGroup>
				</SortableContext>
				{!isCodeBlock && (
					<button
						className="KTR-add-slot-button"
						onClick={handleAddClick}
						disabled={
							slotsState && slotsState?.length >= 10
								? true
								: false
						}
					>
						+ ADD NEW SLOT
					</button>
				)}
			</div>
		</DndContext>
	);
};
