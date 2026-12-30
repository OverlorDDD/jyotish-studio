#!/usr/bin/env bash
# open: check out the news-data branch (or DATA_BRANCH) (created empty the first time); save: commit and push it.
set -euo pipefail
branch="${DATA_BRANCH:-news-data}"
dir="${RUNNER_TEMP:?}/$branch"
if [[ "$1" == open ]];then
 if git fetch --quiet --depth=1 origin "$branch" 2>/dev/null;then
  git worktree add --quiet -B "$branch" "$dir" FETCH_HEAD
 else
  git worktree add --quiet --detach "$dir" HEAD
  git -C "$dir" checkout --quiet --orphan "$branch"
  git -C "$dir" rm -rf --quiet --ignore-unmatch .
 fi
elif [[ "$1" == save ]];then
 [[ -d "$dir" ]] || exit 0
 git -C "$dir" add -A
 if git -C "$dir" diff --cached --quiet;then echo 'Nothing new to save.';exit 0;fi
 git -C "$dir" -c user.name='galaxiora-news' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' commit --quiet -m "$2"
 git -C "$dir" push --quiet origin "HEAD:refs/heads/$branch"
else
 echo 'Usage: data-branch.sh open|save [message]' >&2;exit 2
fi
