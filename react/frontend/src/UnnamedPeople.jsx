import usePeople from './People';
import AddPerson from './AddPerson';
import useAndProcessPhotos from './FetchAndProcessPhotos';
import { useNavigate } from 'react-router-dom';

function UnnamedPeople({ token }) {
  const navigate = useNavigate();
  const { people: unnamedPeople, photos } = usePeople(token, false);
  const { photosList } = useAndProcessPhotos(token, photos);

  return (
    <div className="people-section">
      <p>Unnamed people below:</p>
      <table>
        <tbody>
          <tr>
            {photosList?.length ? (
              photosList.map((photo, index) => (
                <td key={index}>
                  <div
                    className="photo-card"
                    role="button"
                    tabIndex={0}
                    onClick={() => unnamedPeople?.[index]?.id && navigate(`/people/${unnamedPeople[index].id}?name=Unnamed`)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        if (unnamedPeople?.[index]?.id) navigate(`/people/${unnamedPeople[index].id}?name=Unnamed`);
                      }
                    }}
                  >
                    <img src={photo[1]} alt={`unnamed-${index}`} />
                  </div>
                  <AddPerson
                    token={token}
                    personID={unnamedPeople?.[index]?.id}
                    index={index}
                    text="Set name..."
                  />
                </td>
              ))
            ) : (
              <td>Null photos</td>
            )}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export default UnnamedPeople;