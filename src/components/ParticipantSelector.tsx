import { useState, useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';

export interface Participant {
    id: number;
    name: string;
    gender: string;
    source_id?: string;
}

interface ComponentProps {
    label: string;
    onSelect?: (participant: Participant | null) => void;
    selectedParticipant?: Participant | null;
    selectedParticipants?: Participant[];
    onParticipantsChange?: (participants: Participant[]) => void;
    maxParticipants?: number;
    accentColor?: string;
    distance?: string;
}

interface SearchResult {
    id: number;
    name: string;
    gender: string;
    source_id?: string;
}

const PARTICIPANT_COLORS = ['#00AEEF', '#F97316', '#8B5CF6', '#10B981', '#EAB308'];

export default function ParticipantSelector({
    label,
    onSelect,
    selectedParticipant = null,
    selectedParticipants,
    onParticipantsChange,
    maxParticipants = 5,
    accentColor = '#00AEEF',
    distance
}: ComponentProps) {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<SearchResult[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [highlightedIndex, setHighlightedIndex] = useState(-1);
    const inputRef = useRef<HTMLInputElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const highlightedItemRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!query || query.length < 2) {
            setResults([]);
            return;
        }

        const fetchParticipants = async () => {
            setLoading(true);
            const url = new URL('/api/results', window.location.origin);
            try {
                url.searchParams.set('name', query);
                if (distance) {
                    url.searchParams.set('distance', distance);
                }
                const response = await fetch(url.toString());
                if (!response.ok) {
                    throw new Error(`API error: ${response.status} ${response.statusText}`);
                }
                const data = await response.json();
                if (Array.isArray(data)) {
                    setResults(data);
                    setHighlightedIndex(-1);
                } else {
                    setResults([]);
                }
            } catch (error) {
                console.error("Failed to fetch participants from", url.toString(), ":", error);
            } finally {
                setLoading(false);
            }
        };

        const timeoutId = setTimeout(fetchParticipants, 300);
        return () => clearTimeout(timeoutId);
    }, [query, distance]);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (e.target && dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Scroll highlighted item into view
    useEffect(() => {
        if (highlightedItemRef.current) {
            highlightedItemRef.current.scrollIntoView({
                block: 'nearest',
                behavior: 'smooth'
            });
        }
    }, [highlightedIndex]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (!isOpen || results.length === 0) return;

        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                setHighlightedIndex(prev => (prev < results.length - 1 ? prev + 1 : 0));
                break;
            case 'ArrowUp':
                e.preventDefault();
                setHighlightedIndex(prev => (prev > 0 ? prev - 1 : results.length - 1));
                break;
            case 'Enter':
                e.preventDefault();
                if (highlightedIndex >= 0 && results[highlightedIndex]) {
                    const participant = results[highlightedIndex];
                    if (selectedParticipants && onParticipantsChange) {
                        if (
                            !selectedParticipants.some(selected => selected.id === participant.id) &&
                            selectedParticipants.length < maxParticipants
                        ) {
                            onParticipantsChange([...selectedParticipants, participant]);
                        }
                        setIsOpen(false);
                        setQuery('');
                    } else {
                        onSelect?.(participant);
                        setIsOpen(false);
                        setQuery('');
                    }
                }
                break;
            case 'Escape':
                setIsOpen(false);
                break;
        }
    };

    const handleClear = () => {
        onSelect?.(null);
        setQuery('');
        setResults([]);
        inputRef.current?.focus();
    };

    const isMulti = Boolean(selectedParticipants && onParticipantsChange);
    const participants = selectedParticipants ?? [];
    const addParticipant = (participant: Participant) => {
        if (participants.some(selected => selected.id === participant.id) || participants.length >= maxParticipants) return;
        onParticipantsChange?.([...participants, participant]);
        setIsOpen(false);
        setQuery('');
    };

    if (isMulti) {
        return (
            <div className="participant-tag-field" ref={dropdownRef}>
                <label className="participant-tag-label" style={{ color: accentColor }}>{label}</label>
                <div
                    className="participant-tag-input"
                    style={{ '--tag-accent': accentColor } as React.CSSProperties}
                    onClick={() => inputRef.current?.focus()}
                >
                    {participants.map((participant, index) => (
                        <span
                            className="participant-tag"
                            key={participant.id}
                            style={{ '--tag-color': PARTICIPANT_COLORS[index] } as React.CSSProperties}
                        >
                            <span className="participant-tag-dot" />
                            <span>{participant.name}</span>
                            <button
                                type="button"
                                aria-label={`Noņemt ${participant.name}`}
                                onClick={(event) => {
                                    event.stopPropagation();
                                    onParticipantsChange?.(participants.filter(selected => selected.id !== participant.id));
                                }}
                            >
                                <X size={13} />
                            </button>
                        </span>
                    ))}
                    {participants.length < maxParticipants && (
                        <div className="participant-tag-search">
                            <Search size={16} aria-hidden="true" />
                            <input
                                ref={inputRef}
                                type="text"
                                value={query}
                                placeholder={participants.length === 0 ? 'Meklēt un pievienot dalībniekus...' : 'Pievienot vēl...'}
                                onChange={(event) => {
                                    setQuery(event.target.value);
                                    setIsOpen(true);
                                }}
                                onFocus={() => setIsOpen(true)}
                                onKeyDown={handleKeyDown}
                                aria-label="Meklēt dalībnieku"
                            />
                        </div>
                    )}
                </div>
                {isOpen && query.length >= 2 && results.length > 0 && (
                    <div className="participant-tag-dropdown">
                        {results
                            .filter(participant => !participants.some(selected => selected.id === participant.id))
                            .map((participant, index) => (
                                <div
                                    key={participant.id}
                                    ref={highlightedIndex === index ? highlightedItemRef : null}
                                    className={`participant-tag-option ${highlightedIndex === index ? 'highlighted' : ''}`}
                                    onClick={() => addParticipant(participant)}
                                    onMouseEnter={() => setHighlightedIndex(index)}
                                >
                                    <span className="participant-tag-option-dot" style={{ background: PARTICIPANT_COLORS[participants.length] }} />
                                    {participant.name}
                                </div>
                            ))}
                    </div>
                )}
                {isOpen && query.length >= 2 && results.length === 0 && !loading && (
                    <div className="participant-tag-dropdown participant-tag-empty">Dalībnieks nav atrasts</div>
                )}
                <div className="participant-tag-hint">
                    {participants.length}/{maxParticipants} dalībnieki · izvēlies vismaz 2 salīdzināšanai
                </div>
            </div>
        );
    }

    return (
        <div className="relative w-full" ref={dropdownRef}>
            {/* Label */}
            <label
                style={{
                    display: 'block',
                    fontSize: '12px',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    marginBottom: '10px',
                    color: accentColor
                }}
            >
                {label}
            </label>

            {/* Input Container */}
            <div className="relative group">
                {/* Selected state - matches input styling */}
                {selectedParticipant ? (
                    <div
                        style={{
                            width: '100%',
                            background: 'white',
                            border: `2px solid ${accentColor}`,
                            borderRadius: '12px',
                            paddingLeft: '14px',
                            paddingRight: '40px',
                            paddingTop: '12px',
                            paddingBottom: '12px',
                            fontSize: '14px',
                            color: '#1E293B',
                            display: 'flex',
                            alignItems: 'center',
                            position: 'relative',
                            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)'
                        }}
                    >
                        <span style={{ flex: 1, fontWeight: 500 }}>{selectedParticipant.name}</span>
                        <button
                            style={{
                                position: 'absolute',
                                right: '10px',
                                top: '50%',
                                transform: 'translateY(-50%)',
                                width: '24px',
                                height: '24px',
                                borderRadius: '50%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#94A3B8',
                                background: 'transparent',
                                border: 'none',
                                cursor: 'pointer',
                                transition: 'all 0.2s'
                            }}
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                handleClear();
                            }}
                            onMouseDown={(e) => {
                                e.preventDefault();
                            }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.background = '#F1F5F9';
                                e.currentTarget.style.color = '#64748B';
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.background = 'transparent';
                                e.currentTarget.style.color = '#94A3B8';
                            }}
                        >
                            <X size={14} />
                        </button>
                    </div>
                ) : (
                    /* Search input */
                    <div className="relative">
                        <input
                            ref={inputRef}
                            type="text"
                            style={{
                                width: '100%',
                                background: 'white',
                                border: '1px solid #E2E8F0',
                                color: '#1E293B',
                                borderRadius: '12px',
                                paddingLeft: '44px',
                                paddingRight: '40px',
                                paddingTop: '12px',
                                paddingBottom: '12px',
                                fontSize: '14px',
                                transition: 'all 0.2s',
                                outline: 'none',
                                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)'
                            }}
                            placeholder="Meklēt..."
                            value={query}
                            onChange={(e) => {
                                setQuery(e.target.value);
                                setIsOpen(true);
                            }}
                            onFocus={(e) => {
                                setIsOpen(true);
                                e.target.style.borderColor = accentColor;
                                e.target.style.boxShadow = `0 0 0 3px ${accentColor}20`;
                            }}
                            onBlur={(e) => {
                                e.target.style.borderColor = '#E2E8F0';
                                e.target.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.05)';
                            }}
                            onKeyDown={handleKeyDown}
                        />
                        <Search
                            size={16}
                            style={{
                                position: 'absolute',
                                left: '14px',
                                top: '50%',
                                transform: 'translateY(-50%)',
                                color: loading ? accentColor : '#94A3B8',
                                transition: 'color 0.2s'
                            }}
                        />
                        {query && (
                            <button
                                style={{
                                    position: 'absolute',
                                    right: '10px',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    width: '24px',
                                    height: '24px',
                                    borderRadius: '50%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: '#94A3B8',
                                    background: 'transparent',
                                    border: 'none',
                                    cursor: 'pointer',
                                    transition: 'all 0.2s'
                                }}
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setQuery('');
                                    setResults([]);
                                    inputRef.current?.focus();
                                }}
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.background = '#F1F5F9';
                                    e.currentTarget.style.color = '#64748B';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.background = 'transparent';
                                    e.currentTarget.style.color = '#94A3B8';
                                }}
                            >
                                <X size={14} />
                            </button>
                        )}
                    </div>
                )}

                {/* Dropdown */}
                {isOpen && results.length > 0 && !selectedParticipant && (
                    <div
                        className="absolute z-50 w-full mt-2 py-2 rounded-xl shadow-lg overflow-hidden animate-fade-in-up"
                        style={{
                            animationDuration: '0.2s',
                            maxHeight: '280px',
                            overflowY: 'auto',
                            background: 'white',
                            border: '1px solid #E2E8F0',
                            boxShadow: '0 10px 40px rgba(0,0,0,0.1)'
                        }}
                    >
                        {results.map((p, index) => (
                            <div
                                key={p.id}
                                ref={highlightedIndex === index ? highlightedItemRef : null}
                                style={{
                                    padding: '10px 16px',
                                    cursor: 'pointer',
                                    background: highlightedIndex === index ? '#F8FAFC' : 'transparent',
                                    color: highlightedIndex === index ? '#1E293B' : '#64748B',
                                    transition: 'all 0.15s'
                                }}
                                onClick={() => {
                                    onSelect?.(p);
                                    setIsOpen(false);
                                    setQuery('');
                                }}
                                onMouseEnter={() => setHighlightedIndex(index)}
                            >
                                {p.name}
                            </div>
                        ))}
                    </div>
                )}

                {/* Empty state */}
                {isOpen && query.length >= 2 && results.length === 0 && !loading && !selectedParticipant && (
                    <div
                        className="absolute z-50 w-full mt-2 py-6 px-4 rounded-xl text-center animate-fade-in-up"
                        style={{
                            animationDuration: '0.2s',
                            background: 'white',
                            border: '1px solid #E2E8F0',
                            boxShadow: '0 10px 40px rgba(0,0,0,0.1)'
                        }}
                    >
                        <p style={{ color: '#94A3B8', fontSize: '14px', marginBottom: '4px' }}>
                            Dalībnieks nav atrasts
                        </p>
                        {distance && (
                            <p style={{ color: '#94A3B8', fontSize: '12px' }}>
                                Varbūt viņš/-a skrēja {distance === 'Tautas' ? 'Sporta' : 'Tautas'} distancē?
                            </p>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
