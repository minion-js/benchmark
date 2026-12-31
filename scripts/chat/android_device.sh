# Runs on the phone. android.py puts the steps of one scenario behind this file.
# Everything that main prints goes to one uinput process, the only source of touches and keys.
# Needs PKG, ACTIVITY, HOME_PKG, TOUCH (event files of the real screen), MODE and REGISTER.

# time between the start of the check and its input
LEAD=150
NL='
'
rm -f $D/log $D/events $D/foreign $D/frames $D/done $D/stream $D/layers $D/uinput.err \
    $D/memory $D/picture.png $D/tree.xml $D/check.mp4

# milliseconds of the wall clock, short enough for 32 bits
now() {
    clock=$EPOCHREALTIME
    seconds=${clock%.*}
    micros=${clock#*.}
    NOW=$(((1${seconds#?????} - 100000) * 1000 + 1${micros%???} - 1000))
}

note() { echo "$*" >> $D/log; }

quit() {
    note "STOP $1"
    exit 1
}

wait_until() {
    while now; [ $NOW -lt $1 ]; do
        rest=$(($1 - NOW))
        if [ $rest -gt 20 ]; then
            part=$((1000 + (rest - 12) % 1000))
            sleep $(((rest - 12) / 1000)).${part#1}
        fi
    done
}

# our app is in front, no call, nobody touched the screen
guard() {
    now
    begun=$NOW
    [ -s $D/foreign ] && quit "somebody touched the screen"
    [ -e $D/stop ] && quit "stopped from the PC"
    call=$(dumpsys telephony.registry | grep mCallState=)
    case "$call" in
        *mCallState=[1-9]*) quit "a call is active" ;;
        *mCallState=0*) ;;
        *) quit "the call state is unknown" ;;
    esac
    state=$(dumpsys window displays | grep -E 'mCurrentFocus=|mFocusedApp=')
    focus=${state#*mCurrentFocus=}
    focus=${focus%%$NL*}
    app=${state#*mFocusedApp=}
    app=${app%%$NL*}
    case "$focus" in
        *" $PKG/"*) ;;
        *" PopupWindow:"*)
            case "$app" in
                *" $PKG/"*) ;;
                *) lost "$focus" ;;
            esac
            ;;
        *" $HOME_PKG/"*) [ "$1" = home ] || lost "$focus" ;;
        *) lost "$focus" ;;
    esac
    now
    note "G $((NOW - begun))"
}

lost() {
    [ "$1" ] && [ -z "$(pidof $PKG)" ] && [ "$STARTED" ] && case "$1" in
        *" $HOME_PKG/"*) quit "ENDED the app ended by itself" ;;
    esac
    quit "another window is in front: $1"
}

base() {
    now
    BASE=$NOW
}

pause() { wait_until $((BASE + $1)); }

# label, time after base, uinput commands
act() {
    wait_until $((BASE + $2 - LEAD))
    guard
    wait_until $((BASE + $2))
    echo "$3"
    note "A $1 $NOW $((NOW - BASE - $2))"
    if [ $MODE = cost ] && [ $1 != key ]; then
        note "R $(dumpsys SurfaceFlinger --latency | head -n 1)"
    fi
}

# label. Not an input, but it brings the app to the front, so only from home or from the app itself
start_app() {
    guard home
    now
    note "A $1 $NOW"
    STARTED=1
    am start -a android.intent.action.MAIN -c android.intent.category.LAUNCHER \
        -f 0x10200000 -n $PKG/$ACTIVITY > /dev/null 2>&1
}

stream() {
    (printf 'POST /control/stream?seconds=10 HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Length: 0\r\nConnection: close\r\n\r\n'; sleep 1) |
        nc 127.0.0.1 8787 > $D/stream 2>&1 &
}

snapshot() {
    now
    note "C $NOW $(head -n 1 /proc/stat)"
    for pid in $(ps -A -o PID,NAME | grep -E " $PKG(:|\$)" | sed -E 's/^ *([0-9]+).*/\1/'); do
        note "P $NOW $(cat /proc/$pid/stat)"
    done
}

# SurfaceFlinger keeps the last 128 frames of a layer, about one second at 120 Hz
poll() {
    while [ ! -e $D/done ]; do
        dumpsys SurfaceFlinger --list |
            sed -E 's/^RequestedLayerState\{(.*#[0-9]+)[ }].*/\1/' |
            grep -E "$PKG|^(MinionImpeller|ImpellerSurface)" |
            grep -vE '^(Background|Bounds|ActivityRecord|Splash|Task|WindowToken)|InputSink' > $D/layers
        while read -r layer; do
            now
            echo "#L $NOW $layer"
            dumpsys SurfaceFlinger --latency "$layer" < /dev/null
        done < $D/layers
        sleep 0.25
    done
}

begin() {
    if [ $MODE = cost ]; then
        snapshot
    else
        poll > $D/frames 2>&1 &
        sleep 0.3
    fi
}

finish() {
    if [ $MODE = cost ]; then
        snapshot
        sleep 1.5
        dumpsys meminfo $PKG > $D/memory
    else
        sleep 0.5
        touch $D/done
    fi
    guard
    screencap -p $D/picture.png > /dev/null
    if [ $MODE != cost ]; then
        [ "$TREE" ] && uiautomator dump $D/tree.xml > /dev/null 2>&1
    fi
    note END
}

open_input() {
    echo "$REGISTER"
    sleep 1.5
    own=$(getevent -p 2> /dev/null | sed -nE '/^add device/{s/.*: //;h;};/name:.*"Chat Bench"/{x;p;x;}')
    [ "$own" ] || quit "FAILED the input device did not appear"
    getevent -t $own > $D/events 2> /dev/null &
    for file in $TOUCH; do
        getevent -t $file >> $D/foreign 2> /dev/null &
    done
    sleep 0.3
    # an event that Android ignores ties the wall clock to the clock of the kernel
    for number in 1 2 3 4 5 6 7 8; do
        sleep 0.03
        now
        note "S $number $NOW"
        echo "{\"id\":1,\"command\":\"inject\",\"events\":[4,4,$number,0,0,0]}"
    done
    sleep 0.1
}

close_input() {
    touch $D/done
    # a gesture that has begun ends first, with the finger up
    sleep 0.7
    kill $(jobs -p) 2> /dev/null
}

run() {
    trap close_input EXIT
    open_input
    main
}
