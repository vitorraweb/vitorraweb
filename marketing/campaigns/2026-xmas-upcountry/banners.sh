#!/bin/zsh
set -e
P="/Users/iamjohnseyi/dev/vitorraweb 2/frontend/public"
O="$P/email/xmas"
G="/System/Library/Fonts/Supplemental/Georgia Bold.ttf"
A="/System/Library/Fonts/Supplemental/Arial Bold.ttf"
W=1200; H=640
# banner <out> <src> <gravity> <eyebrow> <headline> [extra overlay args...]
banner() {
  out=$1; src=$2; grav=$3; eyebrow=$4; head=$5; shift 5
  magick "$src" -resize ${W}x${H}^ -gravity $grav -extent ${W}x${H} \
    \( -size ${H}x${W} gradient:'rgba(14,14,14,0.92)-rgba(14,14,14,0.05)' -rotate -90 \) -gravity center -compose over -composite \
    \( -size ${W}x220 gradient:'rgba(14,14,14,0)-rgba(14,14,14,0.55)' \) -gravity south -compose over -composite \
    "$@" \
    -fill '#C5B27A' -draw "rectangle 70,250 150,254" \
    -gravity northwest -font "$A" -pointsize 24 -kerning 3 -fill '#D4C49A' -annotate +70+200 "$eyebrow" \
    -font "$G" -pointsize 62 -kerning 0 -interline-spacing 4 -fill '#FFFFFF' -annotate +70+282 "$head" \
    -strip -quality 82 -sampling-factor 4:2:0 "$O/$out"
}
banner hero-battery.jpg "$P/images/stock/hills-road.jpg" center "CHRISTMAS ON THE ROAD" $'Going upcountry?\nCheck your battery\nbefore you set off.' \
  \( "$P/varta/range.webp" -resize 560x \) -gravity southeast -geometry +30+26 -compose over -composite
banner hero-fuel.jpg "$P/images/stock/highway-sunset.jpg" center "THE FESTIVE SEASON" $'Travel more this\nChristmas. Spend\nless on fuel.'
banner hero-lastdate.jpg "$P/images/stock/kampala-skyline.jpg" center "BEFORE THE HOLIDAY" $'Last fittings and\ncollections before\nChristmas.'
banner hero-parts.jpg "$P/marketing/fet-kampala/fitted.jpg" center "NEW YEAR, SAME SAVING" $'Fit it now.\nPay slowly\nby slowly.'
magick -size ${W}x${H} xc:'#000000' \( "$P/display/fet-device.jpg" -resize 640x \) -gravity east -geometry -40+0 -composite "$O/_ref-base.jpg"
banner hero-referral.jpg "$O/_ref-base.jpg" center "A THANK YOU FROM VITORRA" $'Share the saving.\nUGX 100,000\nfor each of you.'
rm -f "$O/_ref-base.jpg"
# Signature portrait: round, 2x of 72px.
magick "$P/team/Victor Lojum - Head of Operations.jpg" -gravity north -crop 1300x1300+0+60 +repage -resize 144x144 \
  \( -size 144x144 xc:none -fill white -draw "circle 72,72 72,0" \) -compose copy_opacity -composite -strip "$O/victor.png"
# Product cut-outs on white for cards.
magick "$P/varta/efb.webp" -background white -flatten -resize 520x -strip -quality 85 "$O/varta-blue.jpg"
magick "$P/marketing/fet-kampala/in-hand.jpg" -gravity center -crop 676x676+262+0 +repage -resize 520x520 -strip -quality 82 "$O/fet-square.jpg"
magick "$P/images/stock/hills-road.jpg" -resize 520x520^ -gravity center -extent 520x520 -strip -quality 80 "$O/road-square.jpg"
