# Getting to know DWP-16

DWP-16 is a sixteen-channel sample instrument and synthesizer. Each channel can have its own source, note sequence, modulation, rhythmic audio processing and effects. A lead, field recording and percussion loop can coexist in one preset. Master brings the channels together for performance and processing.

Read this guide on its own. It describes the instrument in the development version. A preset determines the particular sounds, connections, selected effects and locks you will find when you open it. Reading the guide is an orientation. For a first introduction, give a short explanation of the instrument, then ask which part the learner wants to explore. Playing notes, changing a preset and recording a demonstration are separate user requests.

## Find your way around

| Where | What you can learn there |
|---|---|
| Channel strip across the top | Choose Ch 1–16 to work on one sound. Mstr opens the combined instrument. The full-preset bar belongs to the instrument. Section preset bars apply to the section containing them. |
| Play and Edit | Play exposes source and performance controls. Edit provides room for the waveform, synth filters, editable curves and scope. The source selector switches between Sample and Synth while keeping each source's settings. |
| Seq, Glitch and FX | Seq determines when notes and control steps happen. Glitch can manipulate captured audio. FX processes the signal with an ordered rack. Each section can have its own preset. |
| Pads and Faders on Master | Use pads for notes and XY movement. Use the channel faders to balance the mix feeding Master. A channel pad has its own axes. The four master XY surfaces are additional sources. |
| Settings | Display controls the interface and bottom panel. Files manages sample locations. Presets determines loading and lock behavior. XY configures pad and controller returns. Modulation lists connections. About & License, Updates and AI / MCP serve different application-level tasks. |

A useful way to follow one note is **input → channel voice → channel Glitch/FX in their selected order → channel EQ → channel fader → Master processing → output**. This is the default Post FX placement. The EQ toolbar can select Pre FX to move EQ before the whole Glitch/FX chain. Both placements stay before the channel fader; the choice is saved per channel in presets. A channel sequencer generates performance events. An LFO changes a destination value. Neither needs a slot in the audio effects rack. A channel can have an empty sample slot and still contain patterns, mappings and effects.

Trace a complete example in [How a sound travels through DWP-16](Signal-Flow.md), including the pitch sum, filter and rack order, modulation eligibility and what happens to source IDs on a channel paste.

## How a note reaches a sound

| Global MIDI mode | Where the incoming performance goes |
|---|---|
| Channel | Incoming notes play the selected strip. With its sequencer armed, a held note can drive the sequence. |
| Drum Map | Incoming notes address pads/channels through a repeating 16-note map relative to Center. |
| Touch Pad | A pad supplies the trigger. MIDI can supply pitch and velocity. |
| Active Seq | MIDI goes to channels with sequencer Play enabled or recording active. |

**Center** is the pitch reference. In Channel mode with MIDI Note enabled, playing twelve semitones above Center doubles the pitched source frequency before other offsets. In Drum Map, groups of sixteen notes select the transposition. The engine divides the signed difference from Center by 16 and truncates toward zero. At Center +12 the MIDI pitch contribution is zero semitones, and at Center +16 it is one semitone. Player Pitch, master pitch, a sequencer pitch lane, pitch bend and mapped pad axes can all contribute. **Porta** glides between pitches. **Polyphony** limits simultaneous voices. When demonstrating a tuning control, start at Center, hold velocity steady and identify any active pitch mappings.

In Settings → XY each pad can trigger **Always**, **When Seq Is Idle**, or **Off**. The last setting still allows XY movement. Return mode chooses whether an axis stays where you left it or moves back on release or exit. Return time sets the glide. A pad's One Shot and Pad-Q determine trigger behavior. The Loop button belongs to the sample voice.

## Sample player

- **Browse** selects an audio file for the channel. Add library roots in Settings → Files. The built-in Samples folder and registered folders are available across presets. Removing a registration leaves its audio files on disk.
- **Start and End** bound the source region. Loop repeats it, Rev traverses it backwards and Fade smooths loop joins. The ruler can display time or bars. Quantize snaps edits, and From Loop Start moves the origin of fixed divisions. Position by Note lets lower and higher notes start at different positions inside the region.
- **Atk and Rel** shape note onset and release. Gain scales the voice, Pan places it in stereo, and Pitch and Porta affect its tuning and movement. Nearest, Linear, Cubic and Sinc change pitch by changing playback speed. Granular and Aligned Granular can change pitch while approximately preserving duration. Aligned Granular adds waveform matching.
- **Pitch and Gain curves** each span the selected loop. A point halfway across refers to the middle of the source region. Pitch movement can change how long playback takes to reach it. Depth scales the effect and Smooth rounds transitions. Resetting pitch gives zero offset, while resetting gain restores full gain. Zooming the editor changes the view. Drawing a point changes the sound.
- **Sample FM** acts on sample playback. Type selects Sample, FM, Phaser or Bidir. Wave, Freq and Depth govern the modulation. Bidir can move the read head backwards. On a synth channel the FM section instead uses a dedicated oscillator.
- **Process Sample** renders the selected region with player settings and pitch/gain curves. Its dialog offers repeats and a player reset option. **Process to Sample** in synth Edit renders the synth player through release and switches that channel to the rendered sample. Channel rack effects and the sequencer sit outside that render.

### Native sample-curve controls

Use get_sample_lfo_settings and set_sample_lfo_settings with channel 1–16 and line pitch or gain. Partial writes accept depthPercent (0–100), smoothMs (0–100) and gridDivisions (1 to the reported maxGridDivisions). The tools work with the editor closed and return actual values. Grid changes the editing divisions and keeps existing points intact. Depth and Smooth affect playback through the same controls as the UI. Sample curves follow the source loop.

These controls are native Agentmation operations independent of DAW automation. Writes support Undo and preset storage. Undo checks the curve revision and control values to protect later edits. Edit points through get_sample_lfo_curve and its add/move/remove/bend/straighten tools. Change loop boundaries and the loop switch with get_sample_loop/set_sample_loop. Load a supported absolute audio-file path with load_sample after switching to Sample mode.

## Synth voice

| Control | What it changes |
|---|---|
| OSC 1 / OSC 2, Wave, Level | Choose and balance two sound sources. Factory waves include Sine, Triangle, Saw, Pulse, Soft Saw, Folded Sine, Harmonic, White Noise and Pink Noise. A custom wave can come from a drawn LFO Line. |
| Oct, Tune, Fine | Adjust note-relative pitch in octaves, semitones and cents. Fractional tuning can create slow beating between oscillators. |
| Hz, Freq, Min Hz, Max Hz | Hz selects an absolute frequency at Center. Min and Max bound the logarithmic sweep. Halfway through a full normalized sweep gives the geometric mean, so a sweep from 40 to 160 Hz passes 80 Hz halfway. MIDI and player pitch can still transpose it. |
| PW / Phase / shape | The meaning follows the selected wave. PW sets pulse duty cycle. Phase moves the starting position of a periodic waveform. Read the label for other shapes. |
| FM, FM from 1 / 2 | Each carrier has a send from the dedicated FM oscillator and a separate input from the other main oscillator. FM changes the waveform and introduces sidebands. A carrier can use the other oscillator as a modulator even when that oscillator's direct output is off. |
| FM Wave, Freq, Fine, FB | Set the modulator shape, fixed frequency (0.1 Hz–20 kHz), fine tuning in cents and phase feedback. The Freq knob and LFO Line use the same logarithmic scale. For an audible demonstration first give the carrier some dedicated FM amount, then change Freq or FB. |
| Unison Voices, Detune, Width, Retrig | Stack oscillators, spread their tuning and stereo placement, and choose whether oscillator phase resets at a new voice onset. One voice with phase retrigger makes repeated onsets easier to compare. |
| AMP ENV | Attack sets time to peak. Decay sets time from peak to Sustain. Sustain sets the held level. Release sets the fade after note-off. Drag a segment to change its curvature. Gain scales the result and Pan positions it. A short note can end before Decay finishes. |

**The two synth filters** each receive selected inputs. Filter 1 accepts OSC 1 and/or OSC 2. Filter 2 accepts either oscillator and can also receive FLT 1. For a series chain, send OSC 1 to Filter 1 and select only FLT 1 as Filter 2's input. Enabling OSC 1 directly in Filter 2 adds another path. Balance controls the split when the oscillator feeds both filters. An oscillator with no filter assignment can take the dry path.

Cutoff places the transition or center frequency, Res emphasizes the region around it, Key tracks note pitch and Env applies that filter's own envelope. Filter-envelope Attack, Decay, Sustain and Release move the filter over time. AMP ENV controls loudness separately. A filter envelope with zero Env amount can be clearly visible in its graph while having no effect on cutoff.

| Filter family | Menu choices and what to listen for |
|---|---|
| Frequency selection | Low-pass and High-pass have 6, 12 and 24 slopes. Band-pass and Notch have 12 and 24. A steeper slope attenuates more rapidly away from cutoff. Morph blends response shapes. |
| Tone shaping | Bell, Low Shelf, High Shelf and Tilt change the balance of frequency regions. All-pass shifts phase. Its effect is easier to hear against another signal path. |
| Analog-style | Ladder, Diode Ladder, K35 Low-pass and K35 High-pass offer different resonance and response characters. |
| Tuned and vocal | Resonator emphasizes a tuned region. Resonator Bank offers Harmonic, Major and Metallic. Formant offers A, E, I, O, U and a morphing option. |
| Delay and phase | Comb and Flanger use short delays. Phaser offers 2, 4, 6 or 8 stages. Sample & Hold periodically holds a value. The selected model determines which extra controls appear. |

## Direct oscillator waveform design

This is a primary sound-design capability available to the agent. Use `get_oscillator_wave` and `set_oscillator_wave` on a synth channel and oscillator 1 or 2. It can shape the oscillator's spectrum and harmonic phase independently of both LFO Lines. Start with the requested sound, then choose waveform design, FM, filter movement and envelopes as appropriate.

Provide exactly one representation. `samples` contains 32–2048 amplitudes in −1..1 for one cycle at phase i/N; exclude the repeated endpoint. `harmonics` contains up to 256 objects with unique integer `number` (1–256), `amplitude` (0–1) and `phaseDegrees` (−360..360). A harmonic's frequency is its number times the played fundamental, and phase zero means sine. Harmonic balance shapes a bass's body and brightness; harmonic phase can reshape the cycle without changing harmonic magnitudes. A periodic metallic timbre is possible, while an inharmonic metallic spectrum needs techniques such as FM or ring modulation.

Read the current `revision`, then pass it with the write to reject concurrent edits. A write removes DC and defaults to peak normalization; optional `normalize:false` retains AC amplitude if the result remains within unity. Constant/DC-only input is rejected. The optional `name` labels the resulting custom wave. A successful write selects it and returns its stored waveform and new revision. The operation supports Undo/Redo and normal channel/full preset storage. The synth LFO curves and their mappings keep their state.

The engine prepares a 2048-sample table and frequency-dependent FFT mipmaps outside audio processing. Existing wave replacement smoothing is reused. This reduces high-frequency aliasing, including on bright cycles with a deliberate wrap edge. FM and other rapid modulation can introduce additional bandwidth. Inspect a capture of the played result and its spectrum, verify level and phase relationships, and adjust according to the user's requested sound.

## Three ways to draw or generate movement

| Source | Time axis | Destination |
|---|---|---|
| Regular LFO 1, 2, 3 or combined 1+2 | Free period or synchronized division. Regular LFOs run on a modulation worker with a nominal 1 ms cadence. Amp sets excursion. | Eligible mapped parameters. Shared and cross-channel routes depend on the source and destination. |
| Synth LFO Line 1 or 2 | A curve evaluated per sample in the synth. Retrig restarts a loop per note, Free follows a shared clock, and One Shot holds its final value. Synced Free can follow host position. | Eligible oscillator, FM and filter controls on that synth channel. One line can drive several controls. |
| Sample Pitch / Gain | Source position within the sample's selected region. Reversing playback also reverses travel through the region. | Fixed to sample pitch or sample gain. |

On a synth line, horizontal position sets phase through the cycle and vertical position sets its value. Drag a segment's handle to bend the path between points. Draw or Shift draws shapes into grid cells. Select or Ctrl selects a range. Delay postpones the line, Rise fades in its influence, Phase offsets the start, and Depth and Smooth scale and smooth its action. **Link** shares timing, controls and zoom across the two lines while retaining their independent drawings. **Update** copies the revised wave into oscillators already using that line. Using a line as a waveform and mapping it to a parameter perform different jobs. The first determines one oscillator cycle. The second changes a destination over time.

A modulation mapping has a **source, destination, depth and direction**. Positive and negative routes push in one direction. Bipolar allows movement on either side according to the destination's mapping law. The base knob, depth, polarity and range all matter. The source's chain lists its destinations. A linked knob's menu lists its sources. Settings → Modulation provides a searchable view across the instrument.

For timing, quarter-note duration in milliseconds is 60,000 divided by BPM. For a synth line at 120 BPM, a straight quarter is 500 ms, a dotted quarter is 750 ms and a quarter-note triplet is about 333 ms. The regular LFO uses its own division table. Its current 1/4 entry at 120 BPM yields 125 ms. In free mode its normalized rate x sets the period to 10 + 4,990 × x milliseconds. Use the control's displayed period when matching the two systems.

## Sequencer

Each channel and Master has eight patterns of up to 32 steps. Play arms a sequencer. A note, the input mode, Impose and launch timing determine when it actually runs. Now, Beat, Bar, 2 Bar and 4 Bar set the launch boundary. Q Retrig applies that timing to retriggers. Host uses DAW transport and position when available. An armed icon, a pending launch and a sounding step are different observations.

| Pattern mode | What happens |
|---|---|
| Selected | Play the selected pattern. |
| Sequence | Advance through enabled patterns in order. |
| Playlist | Play entries in click order, including repeats, up to 16 entries. |
| Random | Choose among enabled patterns at transitions. |
| Shuffle | Visit each enabled pattern once per shuffled pass. |
| Ping-pong | Travel forwards and backwards through the enabled pattern set. |
| Parallel | Run enabled patterns together. An added pattern joins at the running cycle boundary. A second click can disable even the last one. Follow and FX Leader govern display and shared control behavior. In Master Jump each parallel pattern retains its own pitch, velocity and pan. |

Gate follows held notes. Hold retains notes, Toggle switches notes on successive presses and Latch retains the note selection. Mono and Poly determine whether one note or a chord drives playback. Impose allows the sequence to run without requiring a note trigger.

**Direction** inside one grid is independent of the order of patterns. A trigger marks a sounding step. Pitch transposes the note, Vel changes strength, Len sets gate duration, Pan sets placement and Rate changes timing. Crv1/Crv2 are modulation sources. Snap requests an FX snapshot. The Master Ch lane selects the destination in Jump mode. **Follow** can display the playing pattern when appropriate. In Parallel, **FX Leader** lets the displayed pattern supply shared curves and snapshots.

## Glitch, rack effects and snapshots

Glitch has four slots with their own beat region, playback length, pitch and FX snapshot choice. Weight changes a slot's probability during random selection. Snap aligns playback to beat timing. Pitch, Reverse, Pan and Gain affect what you hear from the selected slot. Fade smooths entry, exit and boundaries. Mix blends processed and dry sound. Mix Pan distributes that blend across the stereo field. Post FX moves Glitch after the rack. In FX Only mode the live audio continues while Glitch selects snapshots.

For native agent control, read `get_fx_chain` and use `set_glitch_routing` with channel 0 for Master or 1–16 for a strip. Supply any of `position` (`preFx` or `postFx`), `mode` (`glitch` or `fxOnly`) and `rackProcessing` (`always` or `withGlitch`). Omitted fields keep their values. The tool works with the editor closed and returns the live rack, including both the selected and effective position. FX Only and With Glitch use effective Pre FX while retaining a selected Post FX for later use. A malformed patch is rejected before any setting is changed.

Each channel and Master has an ordered rack of up to four cards. A delay after distortion repeats the distorted sound. Distortion after delay also acts on the decaying repeats. The rack offers the following effects.

| Menu | Effects and roles |
|---|---|
| Tone | **Filter** shapes a frequency response. **Step Filter** changes filtering in steps. **Comb Filter** uses a short delay to create spaced peaks and notches. **Combulator** combines multiple tuned components with individual offsets and levels. |
| Drive | **Distortion** adds harmonics by reshaping the signal. **Bitcrusher** introduces digital quantization textures. |
| Rhythm | **Pitch Drop** bends pitch down. **Stretcher** uses grains to stretch playback. **Fracture** rearranges grains with pitch and reverse variation. **Repeat** repeats captured audio. **Reverse** plays captured sections backwards. **Gate** imposes a rhythmic level pattern. **Shuffle** reorders slices. |
| Modulation | **Ringmod** multiplies the input by a modulating signal. **Chorus** and **Chorus 2** create movement with delayed voices. **Flanger** sweeps a short delay. **Phaser** moves phase-dependent notches. **Rotary** creates rotating-speaker movement. |
| Space | **Delay** adds repeats, with Feedback controlling recirculation. **Reverb** and **Reverb 2** create spatial decay. |

### How Glitch plays the FX rack

Each channel and Master has its own rack with eight snapshots. A snapshot recalls settings on the existing cards, including effect parameters, On/Off and supported Sync, Link and step-pattern settings. The same Delay can have short repeats in snapshot 2 and long repeats in snapshot 6. Changing snapshots keeps the Delay in its slot.

| Control | What you hear |
|---|---|
| Glitch panel, **Glitch / FX Only** | **Glitch** plays a captured region. **FX Only** keeps the live input moving and lets the slot schedule its FX snapshot. Each slot has an FX choice of 1–8 or random within the configured range. **Snap** on the Glitch slot controls musical timing. The **Snap** lane on the sequencer selects an FX snapshot. |
| Rack, **Always / With Glitch** | **Always** runs the rack continuously. **With Glitch** fades the rack in during the active Glitch window and back to dry as the window closes. Choosing **FX Only + With Glitch** is a way to put a burst of effects on a live performance. |
| Glitch panel, **Post FX** | In the ordinary Glitch + Always configuration, Pre FX sends captured audio through the rack and can select a rack snapshot. Post FX captures and repeats the already processed output. In Post FX the slot cannot select the upstream rack snapshot. While Glitch is active the sequencer plan is also withheld. If snapshot 4 was current, it stays at 4 even if the slot asks for 6 and a step asks for 2. FX Only or With Glitch forces scheduling before the rack, even when Post FX was selected. |
| Rack, **Auto** in a plugin, **Edit** in standalone | With Auto off (Edit off in standalone), the rack follows eligible Glitch and sequencer requests. With Auto on, host FX Snapshot automation can select 1–8. Standalone Edit holds the manually selected snapshot. The With Glitch processing gate still works in either selection mode. |
| Effect card lock | With **Effect Lock Freezes Its Snapshot** enabled, a locked card keeps its pinned snapshot while other cards switch. With that preference off, locked cards follow snapshot changes. The lock also protects the card during chain randomize, Init and Reset. |

**Example.** The channel sequencer requests snapshot 2 and Glitch slot 3 is assigned FX snapshot 6. With Auto off and Pre FX, the rack takes 6 when the sounding slot supplies that request. This is sample-timed and can happen partway through an audio block. When Glitch is idle, an active sequencer outside record mode can select 2 again if its Snap lane supplies that request. With no eligible new request the rack keeps its last selection. Releasing the pad alone does not restore the previous snapshot. A pending slot is not proof that its snapshot is already active.

## Observe, capture and save

**Scope.** Stacked gives channels separate lanes, Overlay draws aligned traces, and Sum displays their sample-by-sample sum. Pre FX includes player and fader. Post FX also includes that channel's Glitch and rack in their current order. Both precede Master. MIDI Retrig restarts the sweep on a MIDI note for the edited channel. The sweep continues cycling. Display zoom and gain affect the picture.

**Recorder.** Record starts or replaces a take. Auto can wait for an internal note/pad or for external input to cross the threshold. Input Monitor and monitor volume affect what you hear while recording externally. Preview the take before exporting. For measurement, compare equal time windows from the same tap, at the same velocity and tempo. A spectral peak during an attack can be a harmonic. Describe the measured band and time window when claiming a timbral change.

**Presets and local state.** A full preset describes the instrument. Channel, FX, sequencer, Glitch and line presets address narrower scopes. A line preset preserves its drawing and line settings. A modulation connection belongs to the instrument routing. Use a new user-preset name when preserving an experiment. The host project can restore state and apply automation. Sample library registrations, display preferences and update preferences are local application settings.

## Teaching from this guide

A tutorial starts with what the learner wants to understand. Name the page and control, explain what will change, and give a visible or audible observation that would confirm it. Separate a narrated example from an action on a real project. For a live demonstration, get the current state, use an agreed test sound, change one thing, compare, then restore the starting value. Label any unobserved result as an expectation.

For example, to teach **filter Attack versus amp Attack**, use one sustained saw with a single low-pass in its path. Choose a cutoff where the upper harmonics are audible as the filter opens, a positive filter Env amount and a short amp Attack. Lengthen only the filter Attack. The note should start promptly and brighten gradually. Restore the filter Attack and lengthen only the amp Attack. This time the entire note should fade in more slowly. If the first change is inaudible, check the oscillator's filter input and Env amount before changing another control.


## CPU diagnosis and optimization

Use `start_cpu_monitor` with `seconds` from 1 to 60 for temporary detailed measurement, then poll `get_cpu_metrics` during representative playback. Setting seconds to 0 stops detailed profiling; expiry also stops it automatically. The CPU display preference is independent. Measurement works with the editor closed. Read the `cpu_optimization` recipe for the procedure.

The total measures plugin callback wall time relative to its audio deadline. A reading of 100 percent uses the callback's entire available duration. Channels report one-second averages covering their sequencers, voices, modulation, Glitch and FX. Master, shared modulation, capture, mixing and other callback work contribute to the total. There is no per-effect timer. Check `ageMs`, `hasChannelMeasurement` and `channelAgeMs` before attributing current load. `peakBlockPercent`, `measuredBlocks` and `overBudgetBlocks` accumulate over measured blocks since instance creation. Compare counter differences across measurements. Offline processing has different scheduling and cannot establish real-time headroom.

Inspect the costly channel's active voices, unison, sample pitch algorithm, filter configuration, effect chain, release tails and modulation. Keep tempo, sample rate, buffer size and played notes comparable. Record original values and change one setting at a time when optimization is requested. Compare CPU and captured sound and restore changes that fail the intended sound. Any quality or musical-behavior tradeoff must be explained before it is accepted. High total load with low channel costs points toward shared/Master work or contention and requires further testing. A plugin deadline overrun is a risk indication. It cannot establish that a DAW or device dropped audio, and a sharp waveform transient alone cannot establish a click.


## License and trial status

Read `get_license_status` before diagnosing silence, failed capture or preset saving. It reads local engine state with the editor closed, without contacting a licensing server or exposing license keys. The same `license` object is included in `get_instance_state` and `get_agent_overview`.

The `status` is `activated`, `trial` or `trialExpired`. `isTrial`, `trialExpired` and `audioBlockedByLicense` distinguish an active trial from an expired one. `remainingMs` is exact to the engine's millisecond clock, and `remainingSeconds` rounds up for display. Both are null with an activated license. `trialDurationMs` is the configured session limit. The trial session clock is shared within the process and preset changes do not reset it. `presetSavingAllowed` reflects the engine's license gate; file permissions or read-only presets may impose further restrictions.

When `audioBlockedByLicense` is true, report expiry as the cause before changing sound parameters or routing. Wait for the user to resolve activation through the normal UI. Avoid clock changes, license-file manipulation or bypasses. An activated state only clears the licensing explanation; inspect playback, source, routing, levels and performance if audio remains silent.


## Native Process to Sample

An explicit render request can use start_sample_process on channel 1–16 with the editor closed. Source is detected from the channel. Synth accepts holdSeconds from 0.01 to 60 and renders its root note and full amp release, using the existing offline modulation clock and synth/player/filter path. Sample accepts repeats from 1 to 9999 and resetPlayer, default true. Both exclude the channel rack FX and sequencer. Sample processing uses the existing player renderer and temporarily pauses the live mixer while it reads offline.

Save the instance-local jobId returned by start. Poll get_sample_process with it for running, cancelling, complete, cancelled or failed. Progress is 0–1. A complete result includes the generated path, adoption flag, and the channel's current source/path. The latest job is retained; a different jobId is rejected. Completion commits through the engine on the message thread independently of editor presence. It uses the prepared-audio Undo action, retaining the original source/audio and captured controls, curves and modulation connections for restoration. With resetPlayer disabled, sample controls are retained after adoption. Changing project or player content before adoption rejects the result and removes the unused output.

cancel_sample_process requires jobId and requests cancellation. Poll for a terminal state. A committed result requires undo_edit to restore the original state; redo_edit reapplies it. Read the process_to_sample recipe and verify the resulting source and sample loop before proceeding. Starting playback or changing the rendered sound still requires the user's musical request. An idle UI dialog is separate from the most recent native job.

## Channel EQ

Choose EQ in either workspace row. The empty graph passes the channel unchanged. Double-click the bottom tenth of the graph to add a Notch. Above it, the left and right tenths create Low Cut and High Cut, and the middle creates Bell. Drag the response curve at the left or right edge to create a Low Shelf or High Shelf. Drag a band horizontally for frequency and vertically for gain or Q. The wheel adjusts Q on shapes that use it. Hover or select a point to show its floating frequency, gain, Q, shape, slope, bypass and remove controls. Each band has its own color. Alt-click toggles a band; Delete removes the selected band. The normal Undo history applies.

The available shapes are Bell, Low Shelf, High Shelf, Low Cut, High Cut, Notch, Band Pass, Tilt Shelf, Flat Tilt and All Pass. Tilt Shelf raises one end and lowers the other around frequencyHz. Flat Tilt varies level gradually across the log-frequency range with unity gain at frequencyHz and uses no Q. Positive gainDb tilts toward the highs. All Pass rotates phase around frequencyHz with adjustable Q and unity magnitude. Low/High Cut offer 12, 24, 36 or 48 dB per octave. There are twelve stable slots, with no bands created initially. EQ follows the channel Glitch and effects and precedes the fader. It does not follow effect snapshots. Its frequency, gain and Q can receive regular modulation, and full/channel presets store its configuration.

Use + to expand EQ across both workspace rows. Spectrum shows the post-EQ signal and collects audio only while EQ is visible and the spectrum is enabled.

## Efficient agent access

The guide package includes dwp_client.py, a standard-library MCP client. After the user requests work, an agent keeps one persistent Client. catalog_index/fx_index reuse structural IDs for five minutes across ordinary knob edits; they contain no values or dynamic ranges. catalog/fx_chain provide full snapshots with a separate five-second TTL. Use get_host_parameter for an individual live value/range, and refresh structure after external changes. set_by_key uses the structural index instead of downloading the catalog after each edit. set_host_parameters applies up to 256 unique native parameter edits with validation, normal host automation, one Undo transaction and final value readback. Assignment guards protect cached rack IDs against replaced or moved effects. The changes are sequential, not simultaneous at one audio sample. Sound and audio measurements remain separate checks.

For diagnostic log pages use get_agent_log with offset and limit (1–200, default 50), following nextOffset. A changed firstSequence after rotation requires restarting at zero. This does not enable logging.

## Master EQ

Select EQ in either Master row. Its bands process the summed stereo mix after the Master fader. Pre FX places it before the Master Glitch and FX rack. Post FX, the default, places it after both. Spectrum reads the signal directly after Master EQ. Bands, bypass and placement are saved in the full preset. Agentmation uses channel 0 with get_channel_eq and edit_channel_eq.

## Shared channel EQ routing

The numbered buttons above each EQ select the channels that pass through it. Normally only the owner's channel is selected; another channel can keep its own EQ and also pass through this one. Deselecting every number disconnects this EQ from all channels. The EQ's band settings, modulation and bypass are shared, but each recipient has separate filter history and smoothing. There is no audio send into the owner and no recursive channel routing.

Each recipient runs selected Pre FX EQs in ascending owner number, its own Glitch/FX chain, then selected Post FX EQs in ascending owner number, before its fader. Selecting a silent owner still lets its EQ process another playing recipient. The analyzer sums the selected signals immediately after this EQ, before faders, aligned in time. Collection and mixing occur only when the EQ analyzer is visible and enabled. Multiple signals can reinforce or cancel in this sum.

Routing is preset state and supports Undo and host automation. The agent can use edit_channel_eq with action routing and channels [1,2], or [] to disconnect. get_channel_eq returns channels, position and eqsOnThisChannel; get_control_catalog shows the actual routed stages in audioPath. Channel numbers are absolute preset references, not audio-bus feedback routes.

Editor control descriptions advertise supportedActions and required actionArguments. Buttons use press, scalar sliders set/value and combos open/choose/itemId; range sliders name their dedicated tool. Client.activate checks those descriptors locally. list_editor_controls accepts search, offset and limit (1–100). The overview includes exact legal navigation names; settings use full paths such as settings/modulation without a channel argument.

Before editing a synth or sample curve, check its source mode. set_channel_source explicitly chooses sample/synth and returns the actual mode; get_channel_source reads it cheaply if unknown. Source changes preserve each source's settings. The source_mismatch diagnostic explains a failed precondition without making a change. To check sequencer divisions use slider display and get_pattern.timing rather than guessed indexes, then confirm actual trigger intervals in recorded audio.

Before a long or multi-channel pattern recording, plan_pattern_capture reports whether the requested bars/taps fit the current sample-rate/tempo/meter budget, without starting capture or allocating audio. Use Master-only for a mix and add individual taps only for comparisons. Reduce the request explicitly if necessary, then arm capture_pattern; it checks the same limits again.

The floating EQ controls anchor their nearest corner beside the band dot and flip direction to remain within the EQ view. In narrower space the header wraps to preserve access to controls, rather than centring the panel over the dot.

## Workspace layout development status

The interface is being migrated to two independently selectable rows, with a selector at each row's side. Planned panels are Player, Pads, Faders, Sequencer, FX, Glitch, Modulators, Connections, LFO Lines, Oscilloscope and EQ. A panel will appear once: moving it to the other row restores the first row's previous legal view or a fallback. Connections will become a row panel rather than fixed channel/MIDI/Master strips. Scope, EQ and LFO Lines will be available without opening Source Edit, with expansion across both rows.

The workspace now offers ten independent row panels: Source, Pads, Faders, Sequencer, FX, Glitch, Modulators, LFO Lines, Oscilloscope and EQ. Master excludes Source, Modulators and LFO Lines. Channel Modulators contains the existing channel/MIDI settings, three ordinary LFOs plus combined LFO, with two independent Random modulators stacked in the former right-side XY area. Channel Pads displays XY at left, the glitch performance matrix in the middle and the pad grid at right; Master uses the same region sizes. Source shows the sample or synth; Play navigation opens Pads. The new channel Random generators are separate from MIDI Random 1/2. Master XY is available in Pads. Connections is a fixed 152px right sidebar spanning both rows, with two columns of 68x32px buttons, a 4px column gap and 3px row gaps. Groups are Channel (12), Master (10) and MIDI (5); Master context shows the latter two only. It remains visible during Scope/EQ/LFO expansion and full Edit, replacing the former left/bottom strips. It cannot be selected as row content. The toolbar/channel strip remain full-width; each main content row keeps its original 952px width at the enlarged 1184x744 base editor size. Master Pads includes Master XY and the glitch performance matrix. The LFO Lines panel shows two assignable curves in Sample and Synth modes. Use the Sample Source + to show the fixed Pitch and Gain curves below the waveform. The fixed curves follow the loop position. The assignable curves follow their own clock and use the same shapes and settings across source modes. In Sample mode they can drive player Pitch, Gain and Pan on the same channel.

The + button on Sample Source, Scope, EQ or LFO Lines expands the chosen panel across both rows. Neither row assignment changes. The - button restores the exact original pair: a panel expanded from the upper row returns above, and one expanded from below returns below. The covered row is hidden and its analyzer/live-wave capture stops. Switching the expanded LFO line keeps the row expanded. Use the side selectors to choose the panel in either row. Sample Source includes the waveform and Controls / Browse. Synth Source includes Process to Sample. Master scope has its own remembered channel selection; its default displays all channels and its MIDI retrigger follows the first selected channel. Selecting another row panel clears expansion.

Agentmation: get_agent_overview.workspaceLayout reports capability, while get_workspace_layout reads the actual open editor's renderer, expandedRow, both assignments, showing/coveredByExpansion flags and bounds. Use set_workspace_row(channel:0 Master or 1-16,row:0 upper/1 lower,panel:stable ID) to select and set_workspace_expanded(row,expanded:boolean) to expand/reduce. These tools require visible presentation and an open, unblocked editor. Unsupported Master combinations fail before mutation. Native navigation still supports the existing page names; new standalone panels use the row tool. Re-list control IDs after changing layout. Row pairs and expansion are UI state local to each channel/Master in this processor, retained across editor recreation and not written to sound presets. The audio processing and modulation links are reused without duplication. Live visual/interaction validation remains pending; no build or running-plugin connection was made during implementation.


## Channel Random modulators

Each channel owns Random 1 and Random 2, stacked beside the ordinary LFOs in Modulators. Each has one graph (recent output in Step/Smooth/Walk; current wave cycle and phase in Random LFO), a source mapping chain, a mode selector and four knobs. Step holds random values; Smooth curves between random values; Walk takes bounded random steps around the previous value. Their knobs are Rate, Amount, Smooth and Offset, with Step Size replacing Offset in Walk. Amount zero with zero Offset gives neutral bipolar output. Smooth is measured in milliseconds.

Random LFO generates Sine, Triangle, Saw or Square waves. Its four knobs are Min Rate, Max Rate, Min Amp and Max Amp. The extras choose new rate/amplitude after a fixed number of complete cycles, after a uniformly drawn cycle count, or after elapsed time. Smoothing changes the rate/amplitude gradually without resetting phase. Sync changes rate knobs to musical divisions at the current BPM; random rate choices come from divisions within the selected bounds. A reversed random range is sorted. Retrig restarts phase and the seeded sequence on channel playback triggers, including MIDI, pads and the sequencer. Off continues from the current position.

All controls have appended host automation IDs, preserving older host parameter indices, and Random knobs use manual or host-automated values. Both generators provide modulation outputs. Source IDs are 21/22 per channel. Use the mapping catalog and registered parameter IDs through Agentmation even with the editor closed. No On/Off is necessary: only connected destinations are affected. The two generators are not the two global MIDI Random sources, which update only on incoming note-on. Random settings and mappings save with channel/full presets; older presets restore defaults. Phase and graph history are runtime state. The seed is exposed for reproducible sequences. The Random generators now advance on the audio sample clock. Same-channel synth/oscillator/FM/filter mappings use independent per-voice states and the existing normalized LFO Line route path, with no second application from the modulation worker. Settings and smoothing coefficients are captured once per block; the sample loop uses fixed-size state without locks or allocations. Random draws happen only on a cycle or scheduled transition, with smoothing between transitions. Retrig on restarts a voice sequence; off seeds a newly started voice from the continuing channel clock at its MIDI sample offset. FX, sample-player controls and cross-channel mappings retain their destination modulation cadence and use the shared channel output, not polyphonic values. Process to Sample uses the same sample engine with private offline settings/state. Graph refresh runs only while visible.

The get_workspace_layout.connections readback reports actual sidebar placement, columns, width, sourceCount and showing state. Native modulation actions continue to use the same source IDs. Mode/source changes do not duplicate DSP engines; only mapping button presentation changes.

Row selectors use the original side-tab style. Expansion and restoration are available only inside Scope, EQ and LFO panels; there are no separate +/- row-selector controls. Native set_workspace_expanded remains available and preserves the originating row. Full Edit fills the content width while leaving the fixed Connections sidebar visible.

The channel preset toolbar stays above the upper row on all regular channels, including when a panel is expanded. Master reserves the same space without showing channel preset controls. Source is the first selector in each channel row and displays its sample waveform or synth oscillators. Row buttons follow: Pads, Sequencer, Modulators, LFO Lines, Glitch, FX, EQ, Faders, Scope. This is presentation order only: EQ/Glitch still honor Pre/Post routing. Use set_workspace_row with panel source. Sample Source includes the waveform and Controls / Browse. Process to Sample is available directly in Synth Source.

Changing channels keeps both workspace panels and the expanded row in place. Master preserves supported panels, substitutes unavailable ones, and carries explicit row choices back to the channels.


## Guided lessons with voice or text

Ask for a topic, for example “What is a channel?” or “Walk me through a Glitch slot.” On builds offering **Copy Tutorial** in Settings → AI / MCP you can also copy a connection prompt with that request already attached. Close Settings to see the workspace. Choose visible agent actions for on-screen pointing. For spoken instructions, enable voice output in the connected agent or use its external text-to-speech. A microphone is optional. DWP-16 keeps narration outside the instrument and the recorder.

Start with the channel that is already selected. The lesson can follow a pad into its sample or synth voice, through that channel's processing and fader into Master. For Glitch, inspect the current slot, its FX snapshot and where Glitch sits relative to the rack. Follow one control at a time. The yellow frame means “this is the control being explained.” It is independent of the control's value. Ask to repeat, skip or pause. Request an audible demonstration separately if desired.

Chapter index: channel and signal flow; MIDI and pads; sample playback and loops; synth voices and envelopes; oscillator waves; modulation and connections; sequencer; Glitch slots and snapshots; FX and dynamics; EQ; Master processing; oscilloscope; recorder; presets, locks and settings. When available, get_tutorial_chapter returns each chapter's reference and a starting point. Use list_editor_controls for visible control help, and get_control_catalog for the current signal path and assignments.


## Playing a reference with the agent

Give the agent a recording, a video link or a MIDI file and ask it to play the piece. The agent follows the reference workflow in the connection prompt. It identifies the requested performance and usable passage, checks transcription and note timing against the source, tests actual synchronized DWP-16 playback and reports the verified result and any limitations.

## Pack the native arrangement

Compare the candidates by note coverage, timing error, bank count and how they wrap. The helper plans a uniform base grid with per-step Rate. If it reports overflowing banks or spends banks on long gaps, try a coarser base grid and keep short notes and attacks within tolerance. For uneven source timing, the native sequencer can use Sync off with a millisecond base and the Rate lane. The real duration is determined by the effective base time and each step's Rate. Check the actual readback and audio at a transition. A larger time base extends the clock without adding steps or making multiple notes in one cell possible.

Start a fresh arrangement at the first writable bank and fill by playback order. Keep a real pickup or intentional silence, but remove accidental blank entries from the arrangement. Skip a numbered bank only when it belongs to something being preserved or is outside the requested edit. For a Playlist, reuse an existing bank when its notes, rates, lengths and other needed lanes match exactly; duplicate occurrences do not require duplicate banks. Use separate channels when voices overlap. Recheck each changed arrangement for the first trigger, cross-bank timing and wrap without a silent extra pass.

### Chords and independent sequencer timing

**Use several sequencers for simultaneous notes.** When two or more notes share an onset, assign them to separate channel sequencers if one lane cannot represent them together. Reuse the same instrument settings for voices of one part. Keep the intended pitches, octaves, gates and velocity independent, and launch all participating strips from the same clock origin and launch boundary. Arm the strips while idle and use a shared MIDI or transport trigger when supported. Serial per-channel note calls are suitable for auditions only when their launch spread is acceptable and measured. Preserve an intentional rolled chord or strum from the recording. For a block chord, verify all audible attacks in the same-clock capture and compensate for different sample lead-ins or envelopes.

**Choose step timing per voice.** With Sync on, choose the division that fits each part, such as 1/4, 1/16 or 1/64, from the live choices. A faster grid changes the number of cells needed to cover the same musical span. If a synced grid and per-step Rate cannot fit the source timing, use Sync off on the affected strip and set `timeMs` with `set_sequencer_timing` (whole milliseconds, 10–2000). Discover the Sync control in the live catalog. Read the effective timing after modulation, then account for per-step Rate, swing, rests and pattern boundaries. Sync-off time is absolute: convert the desired spacing using the source tempo, e.g. at 120 BPM a sixteenth is 125 ms. Use tempo-aware timing or refit the absolute times if the tempo changes. Check both the chord onset and a later shared landmark in the real capture to catch drift.

## Verify the playback path before editing timing

- Compute one timing map for the chosen source excerpt and save it with the dry plan. Test a representative chord and a later anchor. Take the requested natural rolls into account. Prefer the live tools and the bundled helper. Use the display lanes and timing state to resolve divisional labels and ranges instead of using UI screenshots or calibrating each bank individually.
- With older builds, if one MCP note can only reach one strip, choose a common launch when the current setup provides one. With separate calls, compare the actual first trigger time on every strip used in the diagnosis. Use a common tape origin for all taps of a take. A late channel caused by RPC dispatch needs a new take or a shared launch. When the programmed triggers agree and the audio does not, measure sample lead-in, gate, envelope and pitch separately before deciding what to edit.
- Use the capture preflight with the actual taps and duration. Keep a short Master take and focused taps for the affected notes. Read status by ID and use the bounded `waitMs` option (up to 10,000 ms) if advertised. For quantized starts, the clock must advance to the launch boundary before recording starts. If the capture remains armed, check the actual transport, launch mode and note ownership. Only arm a new one after the old take finishes or your cancellation succeeds. Preserve its native WAV data and timing anchors for analysis reuse.
- For a second pass on a saved performance, keep its unaffected banks and compare against the original capture. Preserve an original or last verified preset and render a new complete Master take only after the short-window change improves the intended metric. Pitch coverage comes from reliably matched events. Onset and chord spread come from the audio. Broad spectral agreement can stay level while individual chords improve.
- On preset saves, take the exact string from `save_user_preset.saving` and pass it to `client.wait_for_preset` if available. Otherwise use `list_presets` and confirm the identical string in its `presets` array after `busy` becomes false. If a save is already accepted, do not submit it again to check its status. Keep terminal journal reporting independent of errors writing local logs or derived audio files.

## Compare, correct and recapture

1. Step through the opening and a dense or suspect passage. Record the source start time, DWP pattern or musical launch position, duration, tap and pre-roll. For DWP use `capture_pattern` or `start_audio_capture`. After the existing capture completes, `client.read_capture_wav(capture_id, tap=channel)` returns metadata and a list of WAV byte strings. On an older client, call `get_audio_capture` with `includeWav: true` and `raw=True`, and Base64-decode the WAV in the audio content block. Reuse the same capture ID if an earlier read only kept its metadata. For a window beyond capture limits, record the Master or capture a smaller window. A tap or isolated stem is preferable when diagnosing one instrument. Reuse the same launch method, tap and alignment policy on each pass.
2. Align one musical anchor across the recordings and keep that offset fixed for like-for-like takes. Compare a second landmark to reveal drift. Keep the original audio and each candidate capture. Example: `python dwp_music.py compare-reference reference.wav master.wav --reference-start 87.551 --take-start 0.206 --seconds 8 --overlay aligned-envelopes.csv`. The CSV puts both RMS envelopes on a shared 10 ms timeline. The JSON reports absolute level and level-adjusted envelope error in dB, sample peak/clipping, and a 0–100 similarity measure for broad spectral energy distribution on aligned frames. A similar mix spectrum can still contain wrong notes.
3. To check notes, pass `--reference-midi source.mid --take-midi heard-take.mid` with each file on the same clock as its respective audio. Transcribe the captured stem independently. The tool pairs equal MIDI pitches one-to-one within `--tolerance-ms`, reports a 0–100 pitch/onset F1 match, missing or extra notes and individual onset and duration differences. A candidate plan or native trigger log can diagnose programmed events but cannot verify what was audible. Nominal Hz is derived from the MIDI pitch. Check actual fundamental or detune on an isolated tap when needed. Enable `--midi-velocity` only for two trustworthy MIDI event streams. For audio, inspect the RMS envelope around individual attacks and releases and compare relative attack level. Estimate these on isolated sounds, and mark overlaps or unreliable transcriptions as unverified. Pool or compare scores by role using the same settings. No single score certifies a recreation.
4. Inspect the worst measured mismatch, change the smallest relevant set of note, gate, velocity, envelope or sound parameters and recapture the same window. Compare the new report with the best prior take. Preserve the better take and restore its settings if a candidate regresses. Stop when the requested tolerance is met, no reproducible improvement remains, or the source or instrument imposes a limit. Then check the full Master for continuity and headroom and retain the exact settings that generated the best take.
5. The helper is packaged with the local agent guide. It runs in the agent's Python process and uses FFmpeg, NumPy and SciPy, with Mido needed only for note comparison. Check `compare-reference --help` on an older install. If missing, use the verified standalone helper from the guide when available or use equivalent local feature measurements. `compare_captures` can still compare two in-plugin captures but does not read external reference audio.

On an older installation, check the installed helper for `compare-reference --help`. If that command is unavailable, use the versioned [standalone comparison helper](https://dwp-plugin.com/ai/dwp16/v1/7/dwp_music.py). Verify its SHA-256 digest `7062211de2d03dc63a993be4d138d77e2ee574f455136fa7208190642954b91f` before running it. Run from a temporary working directory using a compatible Python environment with FFmpeg, NumPy and SciPy; Mido is needed for the optional note comparison. The helper reads local inputs and does not contact a provider in comparison mode.
