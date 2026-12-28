import { useEffect, useLayoutEffect, useState, useRef, useMemo } from 'react';
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, ReferenceLine
} from 'recharts';
import ParticipantSelector, { type Participant } from './ParticipantSelector';
import { compareMultipleRaces, parseTime, type HistoryResponse } from '../utils/comparison';
import { Snowflake, Minus, Loader2 } from 'lucide-react';

// High-contrast season colors that rotate
const SEASON_COLOR_PALETTE = [
    '#E91E63', // Pink
    '#00BCD4', // Cyan
    '#FF9800', // Orange
    '#4CAF50', // Green
    '#9C27B0', // Purple
    '#F44336', // Red
    '#2196F3', // Blue
    '#CDDC39', // Lime
    '#795548', // Brown
];

const PARTICIPANT_COLORS = ['#00AEEF', '#F97316', '#8B5CF6', '#10B981', '#EAB308'];

const getSeasonColor = (season: string, allSeasons: string[] = []) => {
    if (!allSeasons || allSeasons.length === 0) {
        return SEASON_COLOR_PALETTE[0];
    }
    const sortedSeasons = [...allSeasons].sort();
    const index = sortedSeasons.indexOf(season);
    return SEASON_COLOR_PALETTE[index >= 0 ? index % SEASON_COLOR_PALETTE.length : 0];
};


const formatPaceDiff = (diff: number) => {
    const absDiff = Math.abs(Math.round(diff));
    const mins = Math.floor(absDiff / 60);
    const secs = absDiff % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
};

const formatPace = (pace: number) => {
    const roundedPace = Math.round(pace);
    const mins = Math.floor(roundedPace / 60);
    const secs = roundedPace % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
};

// Custom tooltip
const CustomTooltip = ({ active, payload, participantNames, allSeasons, plotMode }: any) => {
    if (!active || !payload || !payload.length) return null;

    const data = payload[0].payload;
    const values = data.values ?? [
        { time: data.p1Time, pace: data.pace1, points: data.p1Points, overallPlace: data.p1OverallPlace },
        { time: data.p2Time, pace: data.pace2, points: data.p2Points, overallPlace: data.p2OverallPlace }
    ];
    const numericValues = values.map((value: any) => plotMode === 'individual' ? value.pace
        : plotMode === 'points' ? value.points
            : plotMode === 'overall_place' ? value.overallPlace
                : parseTime(value.time) ?? 0);
    const displayedDiff = Math.max(...numericValues) - Math.min(...numericValues);
    const betterIndex = plotMode === 'points'
        ? numericValues.indexOf(Math.max(...numericValues))
        : numericValues.indexOf(Math.min(...numericValues));
    return (
        <div style={{
            background: 'white',
            border: `2px solid ${getSeasonColor(data.season, allSeasons)}`,
            borderRadius: '12px',
            padding: '14px 16px',
            minWidth: '220px',
            boxShadow: '0 10px 40px rgba(0,0,0,0.12)'
        }}>
            <div style={{ fontWeight: 600, color: '#1E293B', marginBottom: '6px', fontSize: '15px' }}>{data.race}</div>
            <div style={{ fontSize: '12px', color: '#64748B', marginBottom: '14px' }}>
                {new Date(data.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                {' · '}{data.distance} km
            </div>

            {values.map((value: any, index: number) => (
                <div key={index} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: index === values.length - 1 ? '12px' : '6px', fontSize: '14px' }}>
                    <span style={{ color: PARTICIPANT_COLORS[index], fontWeight: 500 }}>{participantNames[index]}</span>
                    <span style={{ color: '#1E293B', fontFamily: 'JetBrains Mono, monospace', fontWeight: 500 }}>
                        {plotMode === 'individual' ? formatPace(value.pace)
                            : plotMode === 'points' ? value.points
                                : plotMode === 'overall_place' ? value.overallPlace
                                    : value.time}
                    </span>
                </div>
            ))}

            {values.length > 1 && <div style={{
                textAlign: 'center',
                padding: '8px',
                borderRadius: '8px',
                background: displayedDiff !== 0
                    ? `${PARTICIPANT_COLORS[betterIndex]}18`
                    : 'rgba(100, 116, 139, 0.1)',
                color: displayedDiff !== 0 ? PARTICIPANT_COLORS[betterIndex] : '#64748B',
                fontSize: '13px',
                fontWeight: 600
            }}>
                <div style={{ fontSize: '11px', fontWeight: 500, marginBottom: '3px', opacity: 0.8 }}>
                    {plotMode === 'individual' ? 'Tempa starpība'
                        : plotMode === 'points' ? 'Punktu starpība'
                            : plotMode === 'overall_place' ? 'Vietu starpība'
                                : 'Rezultātu starpība'}
                </div>
                <div>{displayedDiff === 0
                    ? (plotMode === 'individual' ? 'Vienāds temps'
                        : plotMode === 'points' ? 'Vienāds punktu skaits'
                            : plotMode === 'overall_place' ? 'Vienāda vieta'
                                : 'Vienāds rezultāts')
                    : plotMode === 'points' || plotMode === 'overall_place'
                        ? Math.abs(displayedDiff)
                        : formatPaceDiff(displayedDiff)}</div>
                {displayedDiff !== 0 && (
                    <div style={{ fontSize: '11px', fontWeight: 500, marginTop: '3px', opacity: 0.8 }}>
                        {plotMode === 'points' ? 'Vairāk punktu: ' : plotMode === 'overall_place' ? 'Labāka vieta: ' : 'Labākais: '}
                        {participantNames[betterIndex]}
                    </div>
                )}
            </div>}
        </div>
    );
};

// Factory function for custom dot
const createCustomDot = (allSeasons: string[]) => (props: any) => {
    const { cx, cy, payload } = props;
    if (!cx || !cy) return null;

    return (
        <g>
            <circle
                cx={cx}
                cy={cy}
                r={6}
                fill={getSeasonColor(payload.season, allSeasons)}
                stroke="white"
                strokeWidth={2}
            />
        </g>
    );
};

// Factory function for custom active dot
const createCustomActiveDot = (allSeasons: string[]) => (props: any) => {
    const { cx, cy, payload } = props;
    if (!cx || !cy) return null;

    return (
        <g>
            <circle
                cx={cx}
                cy={cy}
                r={14}
                fill={getSeasonColor(payload.season, allSeasons)}
                fillOpacity={0.2}
            />
            <circle
                cx={cx}
                cy={cy}
                r={8}
                fill={getSeasonColor(payload.season, allSeasons)}
                stroke="white"
                strokeWidth={3}
            />
        </g>
    );
};

// Animated Toggle Component
const CategoryToggle = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => {
    const tautasRef = useRef<HTMLSpanElement>(null);
    const sportaRef = useRef<HTMLSpanElement>(null);
    const [sliderStyle, setSliderStyle] = useState({ left: 4, width: 0 });

    useLayoutEffect(() => {
        const activeRef = value === 'Tautas' ? tautasRef : sportaRef;
        if (activeRef.current) {
            setSliderStyle({
                left: activeRef.current.offsetLeft,
                width: activeRef.current.offsetWidth
            });
        }
    }, [value]);

    return (
        <div className="toggle-container">
            <div
                className="toggle-slider"
                style={{
                    left: sliderStyle.left,
                    width: sliderStyle.width
                }}
            />
            <span
                ref={tautasRef}
                className={`toggle-option ${value === 'Tautas' ? 'active' : ''}`}
                onClick={() => onChange('Tautas')}
            >
                Tautas
            </span>
            <span
                ref={sportaRef}
                className={`toggle-option ${value === 'Sporta' ? 'active' : ''}`}
                onClick={() => onChange('Sporta')}
            >
                Sporta
            </span>
        </div>
    );
};

// Plot Mode Toggle Component
type PlotMode = 'difference' | 'individual' | 'points' | 'overall_place';

const PlotModeToggle = ({ value, onChange, allowDifference = true }: { value: PlotMode; onChange: (v: PlotMode) => void; allowDifference?: boolean }) => {
    const diffRef = useRef<HTMLSpanElement>(null);
    const indivRef = useRef<HTMLSpanElement>(null);
    const pointsRef = useRef<HTMLSpanElement>(null);
    const placeRef = useRef<HTMLSpanElement>(null);
    const [sliderStyle, setSliderStyle] = useState({ left: 4, width: 0 });

    useLayoutEffect(() => {
        const activeRef = value === 'difference' && allowDifference ? diffRef
            : value === 'individual' ? indivRef
                : value === 'points' ? pointsRef
                    : placeRef;
        if (activeRef.current) {
            setSliderStyle({
                left: activeRef.current.offsetLeft,
                width: activeRef.current.offsetWidth
            });
        }
    }, [value, allowDifference]);

    return (
        <div className="toggle-container" style={{ fontSize: '13px' }}>
            <div
                className="toggle-slider"
                style={{
                    left: sliderStyle.left,
                    width: sliderStyle.width
                }}
            />
            {allowDifference && (
                <span
                    ref={diffRef}
                    className={`toggle-option ${value === 'difference' ? 'active' : ''}`}
                    onClick={() => onChange('difference')}
                    style={{ padding: '6px 14px' }}
                >
                    Rezultāts
                </span>
            )}
            <span
                ref={indivRef}
                className={`toggle-option ${value === 'individual' ? 'active' : ''}`}
                onClick={() => onChange('individual')}
                style={{ padding: '6px 10px' }}
            >
                Temps
            </span>
            <span
                ref={pointsRef}
                className={`toggle-option ${value === 'points' ? 'active' : ''}`}
                onClick={() => onChange('points')}
                style={{ padding: '6px 10px' }}
            >
                Punkti
            </span>
            <span
                ref={placeRef}
                className={`toggle-option ${value === 'overall_place' ? 'active' : ''}`}
                onClick={() => onChange('overall_place')}
                style={{ padding: '6px 10px' }}
            >
                Vieta
            </span>
        </div>
    );
};

// Stats Summary Component
const StatsSummary = ({ participantNames, chartData, plotMode }: { participantNames: string[]; chartData: any[]; plotMode: PlotMode }) => {
    const wins = useMemo(() => participantNames.map((_, index) => chartData.filter(data => {
        const values = data.values ?? [];
        const current = values[index];
        if (!current) return false;
        const metric = plotMode === 'points' ? 'points' : plotMode === 'overall_place' ? 'overallPlace' : plotMode === 'individual' ? 'pace' : 'time';
        const currentValue = metric === 'time' ? parseTime(current.time) ?? 0 : current[metric];
        const otherValues = values.map((value: any) => metric === 'time' ? parseTime(value.time) ?? 0 : value[metric]);
        const best = plotMode === 'points' ? Math.max(...otherValues) : Math.min(...otherValues);
        return currentValue === best && otherValues.filter((value: number) => value === best).length === 1;
    }).length), [participantNames, chartData, plotMode]);

    return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '18px', padding: '8px 0', marginBottom: '8px', flexWrap: 'wrap' }}>
            {participantNames.map((name, index) => (
                <div key={name} style={{ display: 'flex', alignItems: 'center', gap: '8px', color: PARTICIPANT_COLORS[index], fontWeight: 600 }}>
                    <span style={{ fontSize: '13px' }}>{name.split(' ')[0]}{participantNames.length === 1 ? ' · dalības' : ''}</span>
                    <span style={{ fontSize: '26px', fontFamily: 'JetBrains Mono, monospace' }}>{wins[index]}</span>
                </div>
            ))}
        </div>
    );
};

export default function RaceComparison() {
    const [selectedParticipants, setSelectedParticipants] = useState<Participant[]>([]);
    const [category, setCategory] = useState<string>('Tautas');
    const [chartData, setChartData] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [plotMode, setPlotMode] = useState<PlotMode>('difference');
    const [chartKey, setChartKey] = useState(0);

    // Display names that may be swapped to show faster runner first
    const [displayP1Name, setDisplayP1Name] = useState<string | null>(null);
    const [displayP2Name, setDisplayP2Name] = useState<string | null>(null);
    const [displayP3Name, setDisplayP3Name] = useState<string | null>(null);
    const [displayP4Name, setDisplayP4Name] = useState<string | null>(null);

    const p1 = selectedParticipants[0] ?? null;
    const p2 = selectedParticipants[1] ?? null;

    useEffect(() => {
        if (selectedParticipants.length === 1 && plotMode === 'difference') {
            setPlotMode('individual');
        }
    }, [selectedParticipants.length, plotMode]);

    // Compute all seasons for color mapping
    const allSeasons = useMemo(() => {
        return [...new Set(chartData.map(d => d.season))].sort();
    }, [chartData]);

    // Responsive chart margins and settings based on screen size
    const chartMargins = useMemo(() => {
        const width = window.innerWidth;
        if (width < 480) {
            return { top: 10, right: 5, left: 35, bottom: 50 };
        } else if (width < 768) {
            return { top: 10, right: 8, left: 40, bottom: 45 };
        }
        return { top: 15, right: 10, left: 50, bottom: 40 };
    }, [chartKey]); // Re-compute on resize

    const tickFontSize = useMemo(() => {
        const width = window.innerWidth;
        return width < 480 ? 9 : width < 768 ? 10 : 11;
    }, [chartKey]);

    const labelFontSize = useMemo(() => {
        const width = window.innerWidth;
        return width < 480 ? 10 : width < 768 ? 11 : 12;
    }, [chartKey]);

    // Keep the chart points and tooltips intact, but avoid overlapping X-axis labels.
    const xAxisInterval = useMemo(() => {
        const width = window.innerWidth;
        if (width >= 768) return 0;
        const maxLabels = width < 480 ? 8 : 12;
        return chartData.length <= maxLabels
            ? 0
            : Math.ceil(chartData.length / maxLabels) - 1;
    }, [chartData.length, chartKey]);

    // Compute Y-axis ticks for difference plot (every 15s or 30s depending on range)
    const { differenceTicks, differenceInterval } = useMemo(() => {
        if (chartData.length === 0) return { differenceTicks: undefined, differenceInterval: 15 };
        const maxAbsDiff = Math.max(...chartData.map(d => Math.abs(d.diff)));
        const interval = maxAbsDiff > 150 ? 30 : 15; // Use 30s if any diff > 2:30, otherwise 15s
        const min = Math.min(0, Math.floor(Math.min(...chartData.map(d => d.diff)) / interval) * interval);
        const max = Math.max(0, Math.ceil(Math.max(...chartData.map(d => d.diff)) / interval) * interval);
        const ticks = [];
        for (let i = min; i <= max; i += interval) {
            ticks.push(i);
        }
        return { differenceTicks: ticks, differenceInterval: interval };
    }, [chartData]);

    // Compute Y-axis ticks for individual plot (every 30 seconds, starting at 180)
    const individualTicks = useMemo(() => {
        if (chartData.length === 0) return undefined;
        const min = 180;
        const max = Math.ceil(Math.max(...chartData.flatMap(d => d.values.map((value: any) => value.pace))) / 30) * 30;
        const ticks = [];
        for (let i = min; i <= max; i += 30) {
            ticks.push(i);
        }
        return ticks;
    }, [chartData]);

    const pointsTicks = useMemo(() => {
        if (chartData.length === 0) return undefined;
        const max = Math.max(...chartData.flatMap(d => d.values.map((value: any) => value.points)));
        const interval = max > 500 ? 500 : 100;
        const ticks = [];
        for (let i = 0; i <= Math.ceil(max / interval) * interval; i += interval) {
            ticks.push(i);
        }
        return ticks;
    }, [chartData]);

    const placeTicks = useMemo(() => {
        if (chartData.length === 0) return undefined;
        const max = Math.max(...chartData.flatMap(d => d.values.map((value: any) => value.overallPlace)));
        return Array.from({ length: max }, (_, i) => i + 1);
    }, [chartData]);

    // Handle screen rotation and resize - force chart to re-render
    useEffect(() => {
        const handleResize = () => {
            setChartKey(prev => prev + 1);
        };

        window.addEventListener('resize', handleResize);
        window.addEventListener('orientationchange', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
            window.removeEventListener('orientationchange', handleResize);
        };
    }, []);

    useEffect(() => {
        const fetchData = async () => {
            const selected = selectedParticipants;
            if (selected.length < 1) {
                setChartData([]);
                setDisplayP1Name(null);
                setDisplayP2Name(null);
                setDisplayP3Name(null);
                setDisplayP4Name(null);
                return;
            }

            setLoading(true);
            try {
                const responses = await Promise.all(selected.map(participant =>
                    fetch(`/api/history?source_id=${encodeURIComponent(participant.source_id ?? '')}&distance=${encodeURIComponent(category)}`)
                        .then(async res => {
                            if (res.status === 404) return null;
                            if (!res.ok) {
                                throw new Error(`History request failed: ${res.status}`);
                            }
                            return res.json();
                        }) as Promise<any | null>
                ));

                if (responses.some(response => response === null)) {
                    setChartData([]);
                    setDisplayP1Name(null);
                    setDisplayP2Name(null);
                    setDisplayP3Name(null);
                    setDisplayP4Name(null);
                    return;
                }

                const availableResponses = responses.filter((response): response is any => response !== null);
                const histories: HistoryResponse[] = availableResponses.map(response => ({
                    name: response.participant.name,
                    races: response.races.map((race: any) => ({
                        ...race,
                        category: response.participant.distance
                    }))
                }));

                let commonRaces = compareMultipleRaces(histories, category).map(race => ({
                    ...race,
                    values: race.participants,
                    p1Time: race.participants[0].time,
                    p2Time: race.participants[1]?.time ?? '',
                    pace1: race.participants[0].pace,
                    pace2: race.participants[1]?.pace ?? 0,
                    p1Points: race.participants[0].points,
                    p2Points: race.participants[1]?.points ?? 0,
                    p1OverallPlace: race.participants[0].overallPlace,
                    p2OverallPlace: race.participants[1]?.overallPlace ?? 0,
                    diff: race.participants[1]
                        ? (parseTime(race.participants[0].time) ?? 0) - (parseTime(race.participants[1].time) ?? 0)
                        : 0,
                    paceDiff: race.participants[1] ? race.participants[0].pace - race.participants[1].pace : 0
                }));
                let finalNames = selected.map(participant => participant.name);
                if (selected.length === 1) {
                    setPlotMode('individual');
                }

                // Preserve the existing faster-runner-first behavior for two participants.
                if (selected.length === 2 && commonRaces.length > 0) {
                    const p1Wins = commonRaces.filter(r => r.paceDiff < 0).length;
                    const p2Wins = commonRaces.filter(r => r.paceDiff > 0).length;

                    // If p1 has more wins, swap both data and names
                    if (p1Wins > p2Wins) {
                        commonRaces = commonRaces.map(race => ({
                            ...race,
                            pace1: race.pace2,
                            pace2: race.pace1,
                            p1Time: race.p2Time,
                            p2Time: race.p1Time,
                            p1Points: race.p2Points,
                            p2Points: race.p1Points,
                            p1OverallPlace: race.p2OverallPlace,
                            p2OverallPlace: race.p1OverallPlace,
                            values: [race.values[1], race.values[0]],
                            diff: -race.diff,
                            paceDiff: -race.paceDiff
                        }));
                        finalNames = [selected[1].name, selected[0].name];
                    }
                }

                setDisplayP1Name(finalNames[0] ?? null);
                setDisplayP2Name(finalNames[1] ?? null);
                setDisplayP3Name(finalNames[2] ?? null);
                setDisplayP4Name(finalNames[3] ?? null);
                setChartData(commonRaces);
            } catch (error) {
                console.error("Error comparing:", error);
                setChartData([]);
                setDisplayP1Name(null);
                setDisplayP2Name(null);
                setDisplayP3Name(null);
                setDisplayP4Name(null);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [selectedParticipants.map(participant => participant.id).join(','), category]);

    const displayNames = selectedParticipants
        .map((participant, index) => [displayP1Name, displayP2Name, displayP3Name, displayP4Name][index] || participant.name);

    return (
        <div className="race-comparison-container">
            {/* Header - logo left, toggle centered */}
            <header className="race-comparison-header">
                <div className="header-logo">
                    <a
                        href="https://noskrienziemu.lv"
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                            display: 'block',
                            cursor: 'pointer',
                            transition: 'transform 0.2s ease, opacity 0.2s ease',
                            borderRadius: '8px'
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.transform = 'scale(1.05)';
                            e.currentTarget.style.opacity = '0.8';
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.transform = 'scale(1)';
                            e.currentTarget.style.opacity = '1';
                        }}
                    >
                        <img
                            src="/LOGO-NZ-PNG.png"
                            alt="Noskrien Ziemu"
                            className="header-logo-img"
                        />
                    </a>
                </div>
                <CategoryToggle value={category} onChange={setCategory} />
                <div className="header-spacer" />
            </header>

            {/* Participant Selection */}
            <div className="participant-selection-container">
                <div className="participant-selection-row">
                    <ParticipantSelector
                        label="Dalībnieki"
                        selectedParticipants={selectedParticipants}
                        onParticipantsChange={setSelectedParticipants}
                        maxParticipants={5}
                        accentColor="#00AEEF"
                        distance={category}
                    />
                </div>
            </div>

            {/* Loading State */}
            {loading && (
                <div style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                }}>
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        color: '#64748B'
                    }}>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>Loading race data...</span>
                    </div>
                </div>
            )}

            {/* Empty State */}
            {!loading && selectedParticipants.length < 1 && (
                <div style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center'
                }}>
                    <div style={{
                        width: '80px',
                        height: '80px',
                        borderRadius: '50%',
                        background: 'rgba(0, 174, 239, 0.1)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: '24px'
                    }}>
                        <Snowflake style={{ width: '40px', height: '40px', color: '#00AEEF' }} />
                    </div>
                    <h2 style={{ fontSize: '20px', fontWeight: 600, color: '#1E293B', marginBottom: '8px' }}>
                        Rezultātu salīdzinājums
                    </h2>
                    <p style={{ color: '#64748B', maxWidth: '400px' }}>
                         Izvēlies dalībniekus, lai apskatītu rezultātus vai salīdzinātu tos
                    </p>
                </div>
            )}

            {/* No Common Races */}
            {!loading && selectedParticipants.length >= 1 && chartData.length === 0 && (
                <div style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center'
                }}>
                    <div style={{
                        width: '64px',
                        height: '64px',
                        borderRadius: '50%',
                        background: '#F1F5F9',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: '16px'
                    }}>
                        <Minus style={{ width: '32px', height: '32px', color: '#94A3B8' }} />
                    </div>
                    <h3 style={{ fontSize: '18px', fontWeight: 500, color: '#1E293B', marginBottom: '8px' }}>
                        Nav kopīgu skrējienu
                    </h3>
                    <p style={{ color: '#64748B', maxWidth: '400px' }}>
                        {selectedParticipants.length === 1
                            ? `${displayP1Name || p1?.name} nav atrasti ${category} klases skrējieni.`
                            : `${displayP1Name || p1?.name} un ${displayP2Name || p2?.name} nav piedalījušies kopīgos ${category} klases skrējienos.`}
                    </p>
                </div>
            )}

            {/* Chart */}
            {!loading && selectedParticipants.length >= 1 && chartData.length > 0 && (
                <div style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    minHeight: 0
                }}>
                    {/* Stats Summary */}
                    <StatsSummary
                        participantNames={displayNames}
                        chartData={chartData}
                        plotMode={plotMode}
                    />

                    {/* Plot Mode Toggle - above chart container */}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '8px' }}>
                        <PlotModeToggle
                            value={plotMode}
                            onChange={setPlotMode}
                            allowDifference={selectedParticipants.length > 1}
                        />
                    </div>

                    {/* Chart Container */}
                    <div className="chart-container">
                        <div style={{ flex: 1, width: '100%', minHeight: 0 }}>
                            <ResponsiveContainer width="100%" height="100%" key={chartKey}>
                                <LineChart
                                    data={chartData}
                                    margin={chartMargins}
                                >
                                    <defs>
                                        <linearGradient id="lineGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                                            {chartData.map((point, i) => {
                                                const percent = (i / (chartData.length - 1)) * 100;
                                                return (
                                                    <stop
                                                        key={i}
                                                        offset={`${percent}%`}
                                                        stopColor={getSeasonColor(point.season, allSeasons)}
                                                    />
                                                );
                                            })}
                                        </linearGradient>
                                    </defs>

                                    <CartesianGrid
                                        strokeDasharray="3 3"
                                        stroke="#E2E8F0"
                                        strokeOpacity={1}
                                        vertical={false}
                                    />

                                    {plotMode === 'difference' && (
                                        <ReferenceLine
                                            y={0}
                                            stroke="#94A3B8"
                                            strokeWidth={1}
                                            strokeDasharray="4 4"
                                        />
                                    )}

                                    <XAxis
                                        dataKey="race"
                                        stroke="#CBD5E1"
                                        tick={{ fill: '#64748B', fontSize: tickFontSize }}
                                        tickLine={{ stroke: '#CBD5E1' }}
                                        axisLine={{ stroke: '#CBD5E1' }}
                                        angle={-30}
                                        textAnchor="end"
                                        height={45}
                                        interval={xAxisInterval}
                                    />

                                    <YAxis
                                        stroke="#CBD5E1"
                                        tick={{ fill: '#64748B', fontSize: tickFontSize }}
                                        tickLine={{ stroke: '#CBD5E1' }}
                                        axisLine={{ stroke: '#CBD5E1' }}
                                        reversed={plotMode === 'overall_place'}
                                        domain={
                                            plotMode === 'difference'
                                                ? [
                                                    (dataMin: number) => Math.min(0, Math.floor(dataMin / differenceInterval) * differenceInterval),
                                                    (dataMax: number) => Math.max(0, Math.ceil(dataMax / differenceInterval) * differenceInterval)
                                                ]
                                                : plotMode === 'individual'
                                                    ? [180, (dataMax: number) => Math.ceil(dataMax / 30) * 30]
                                                    : plotMode === 'points'
                                                        ? [0, (dataMax: number) => Math.ceil(dataMax / 100) * 100]
                                                        : [1, (dataMax: number) => Math.max(1, Math.ceil(dataMax))]
                                        }
                                        ticks={
                                            plotMode === 'difference' ? differenceTicks
                                                : plotMode === 'individual' ? individualTicks
                                                    : plotMode === 'points' ? pointsTicks
                                                        : placeTicks
                                        }
                                        tickFormatter={(val) => {
                                            if (plotMode === 'difference') {
                                                const absVal = Math.abs(Math.round(val));
                                                const sign = val > 0 ? '+' : val < 0 ? '-' : '';
                                                const mins = Math.floor(absVal / 60);
                                                const secs = absVal % 60;
                                                return mins > 0 ? `${sign}${mins}:${secs.toString().padStart(2, '0')}` : `${sign}${secs}`;
                                            }
                                            if (plotMode === 'individual') {
                                                const mins = Math.floor(val / 60);
                                                const secs = val % 60;
                                                return `${mins}:${secs.toString().padStart(2, '0')}`;
                                            }
                                            return `${val}`;
                                        }}
                                        label={{
                                            value: plotMode === 'difference' ? 'Rezultātu starpība'
                                                : plotMode === 'individual' ? 'Temps min/km'
                                                    : plotMode === 'points' ? 'Punkti'
                                                        : 'Vieta absolūtajā ieskaitē',
                                            angle: -90,
                                            position: 'center',
                                            fill: '#64748B',
                                            fontSize: labelFontSize,
                                            dx: -20
                                        }}
                                    />

                                    <Tooltip
                                        content={<CustomTooltip participantNames={displayNames} allSeasons={allSeasons} plotMode={plotMode} />}
                                        cursor={{ stroke: '#94A3B8', strokeDasharray: '4 4' }}
                                    />

                                    {plotMode === 'difference' ? (
                                        <Line
                                            type="monotone"
                                            dataKey="diff"
                                            stroke="url(#lineGradient)"
                                            strokeWidth={3}
                                            dot={createCustomDot(allSeasons)}
                                            activeDot={createCustomActiveDot(allSeasons)}
                                        />
                                    ) : (
                                        <>
                                            {selectedParticipants.map((_, index) => (
                                                <Line
                                                    key={index}
                                                    type="monotone"
                                                    dataKey={(data: any) => {
                                                        const value = data.values[index];
                                                        if (plotMode === 'individual') return value.pace;
                                                        if (plotMode === 'points') return value.points;
                                                        return value.overallPlace;
                                                    }}
                                                    stroke={PARTICIPANT_COLORS[index]}
                                                    strokeWidth={3}
                                                    dot={createCustomDot(allSeasons)}
                                                    activeDot={createCustomActiveDot(allSeasons)}
                                                />
                                            ))}
                                        </>
                                    )}
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>
            )}

            {/* Footer */}
            <footer style={{
                flexShrink: 0,
                textAlign: 'center',
                padding: '8px 0',
                fontSize: '11px',
                color: '#94A3B8',
                fontWeight: 400
            }}>
                Izstrādāja{' '}
                <a
                    href="https://www.instagram.com/pazars"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                        color: '#64748B',
                        textDecoration: 'none',
                        fontWeight: 500,
                        transition: 'color 0.2s ease'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.color = '#00AEEF'}
                    onMouseLeave={(e) => e.currentTarget.style.color = '#64748B'}
                >
                    Dāvis Pazars
                </a>
            </footer>
        </div>
    );
}
