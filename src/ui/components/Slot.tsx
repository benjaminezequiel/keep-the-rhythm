import { getDateBasedOnIndex } from "@/utils/dateUtils";
import React, { useEffect, useRef, useState } from "react";
import { setIcon } from "obsidian";
import * as RadixTooltip from "@radix-ui/react-tooltip";

import { getCurrentCount } from "@/db/queries";
import { Tooltip } from "./Tooltip";
import { SlotSettingsMenu } from "./SlotSettingsMenu";
import { getSlotLabel, weekdaysNames } from "../texts";
import { CalculationType, SlotConfig, TargetCount, Unit } from "@/defs/types";
import { EVENTS, state } from "@/core/pluginState";
import { dependsOnToday } from "./todayRefresh";
import { slotShowsCalcType } from "./slotMenu";

export const Slot = ({
	index,
	option,
	unit,
	calc,
	onDelete,
	isCodeBlock,
}: SlotConfig & {
	onDelete: (index: number) => void;
	isCodeBlock?: boolean;
}) => {
	// TODO: should probably make something that stores data that's not from today so its only udpated on refresh everything!

	const [value, setValue] = useState(0);
	const [unitType, setUnitType] = useState(unit);
	const [optionType, setOptionType] = useState(option);
	const [calcMode, setCalcType] = useState(calc);
	const [progressValue, setProgressValue] = useState(0);
	const [isLoading, setIsLoading] = useState(false);

	const fetchInFlight = useRef(false);
	const fetchQueued = useRef(false);
	// Latest toggle values: the queued retry in updateData's finally must
	// fetch with the current params, not the closure that started the
	// in-flight fetch (2.1 review).
	const paramsRef = useRef({ unitType, optionType, calcMode });
	paramsRef.current = { unitType, optionType, calcMode };
	const menuButtonRef = useRef<HTMLButtonElement | null>(null);
	const [menuOpen, setMenuOpen] = useState(false);

	const closeMenu = () => setMenuOpen(false);

	const plugin = state.plugin;

	const unitLabel =
		optionType === TargetCount.CURRENT_STREAK
			? "days"
			: `${unitType.toLowerCase()}s`;

	const showCalcType = slotShowsCalcType(optionType);

	const localSetters: {
		[Field in "option" | "unit" | "calc"]: React.Dispatch<
			React.SetStateAction<SlotConfig[Field]>
		>;
	} = {
		option: setOptionType,
		unit: setUnitType,
		calc: setCalcType,
	};

	// Persist a config change, mirror it into local state, and close
	// the menu -- the same three steps for every menu field.
	const updateSlotConfig = <Field extends keyof typeof localSetters>(
		field: Field,
		value: SlotConfig[Field],
	) => {
		if (plugin?.data?.settings) {
			plugin.data.settings.sidebarConfig.slots[index][field] = value;
			void plugin.quietSave();
		}
		localSetters[field](value);
		closeMenu();
	};

	const updateData = async () => {
		// Coalesce bursts: one fetch in flight, at most one queued (2.1).
		if (fetchInFlight.current) {
			fetchQueued.current = true;
			return;
		}
		fetchInFlight.current = true;
		const { unitType, optionType, calcMode } = paramsRef.current;
		const isWholeVault = optionType === TargetCount.WHOLE_VAULT;
		if (
			isWholeVault &&
			(plugin.data.stats?.wholeVaultWordCount === undefined ||
				plugin.data.stats?.wholeVaultCharCount === undefined)
		)
			setIsLoading(true);
		try {
			const count = await getCurrentCount(unitType, optionType, calcMode);
			if (optionType === TargetCount.CURRENT_DAY) {
				setProgressValue(
					Math.min(
						(count / state.plugin.data.settings.dailyWritingGoal) *
							100,
						100,
					),
				);
			}
			setValue(count);
		} catch (error) {
			console.error(error);
		} finally {
			if (isWholeVault) setIsLoading(false);
			fetchInFlight.current = false;
			if (fetchQueued.current) {
				fetchQueued.current = false;
				void updateData();
			}
		}
	};

	useEffect(() => {
		const handleRefresh = () => {
			void updateData();
		};
		const handleTodayRefresh = () => {
			if (dependsOnToday(optionType)) void updateData();
		};
		state.off(EVENTS.REFRESH_EVERYTHING, handleRefresh);
		state.on(EVENTS.REFRESH_EVERYTHING, handleRefresh);
		state.off(EVENTS.REFRESH_TODAY, handleTodayRefresh);
		state.on(EVENTS.REFRESH_TODAY, handleTodayRefresh);

		void updateData();

		return () => {
			state.off(EVENTS.REFRESH_EVERYTHING, handleRefresh);
			state.off(EVENTS.REFRESH_TODAY, handleTodayRefresh);
		};
	}, [unitType, optionType, calcMode]);

	function isDayCompleted(dayIndex: number) {
		return (
			state.plugin.data.stats?.daysWithCompletedGoal?.includes(
				getDateBasedOnIndex(dayIndex),
			) ?? false
		);
	}

	return (
		<>
			<div className={"slot" + (menuOpen ? " slot--menu-open" : "")}>
				<div id="customID" className="slot__header">
					<div className="slot__label">
						{getSlotLabel(optionType)}
					</div>
					{!isCodeBlock && (
						<div className="slot__buttons">
							<RadixTooltip.Provider delayDuration={200}>
								<Tooltip content="Slot settings">
									<button
										className="KTR-min-button"
										ref={(el) => {
											menuButtonRef.current = el;
											if (el)
												setIcon(
													el,
													"sliders-horizontal",
												);
										}}
										onClick={() =>
											setMenuOpen((open) => !open)
										}
										aria-haspopup="true"
										aria-expanded={menuOpen}
										aria-controls={
											menuOpen
												? `slot-menu-${index}`
												: undefined
										}
									></button>
								</Tooltip>
								<Tooltip content="Delete">
									<button
										className="KTR-min-button"
										ref={(el) => el && setIcon(el, "x")}
										onClick={() => onDelete(index)}
									></button>
								</Tooltip>
							</RadixTooltip.Provider>
						</div>
					)}
				</div>
				{isLoading ? (
					<div className="slot__data-loading">Loading...</div>
				) : (
					<div className="slot__data">
						<div className="slot__value">
							{value.toLocaleString()}
						</div>
						<div className="slot__unit">
							{unitLabel}
							<span className="slot__unit-avg">
								{showCalcType &&
								calcMode === CalculationType.AVG
									? "/day"
									: ""}
							</span>
						</div>
					</div>
				)}
				{optionType === TargetCount.CURRENT_DAY &&
					unitType !== Unit.CHAR && (
						<div className="today-progress-bar">
							<div
								className={`progress ${progressValue === 100 ? "completed" : ""}`}
								style={{
									width: progressValue + "%",
								}}
							></div>
						</div>
					)}
				{optionType === TargetCount.CURRENT_WEEK && (
					<div className="KTR-week-progress">
						{weekdaysNames.map((_, index) => (
							<div
								key={index}
								className={
									"KTR-dot " +
									(isDayCompleted(index) ? "completed" : "")
								}
							></div>
						))}
					</div>
				)}
			</div>
			{!isCodeBlock && menuOpen && (
				<SlotSettingsMenu
					index={index}
					optionType={optionType}
					unitType={unitType}
					calcMode={calcMode}
					showCalcType={showCalcType}
					anchorRef={menuButtonRef}
					onOptionChange={(option) =>
						updateSlotConfig("option", option)
					}
					onUnitChange={(unit) => updateSlotConfig("unit", unit)}
					onCalcChange={(calc) => updateSlotConfig("calc", calc)}
					onClose={closeMenu}
				/>
			)}
		</>
	);
};
